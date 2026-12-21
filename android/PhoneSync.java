package app.mangoleads.callbacks;

import android.Manifest;
import android.app.job.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CallLog.Calls;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

public final class PhoneSync extends JobService {
    static final int UPDATE=42, PERIODIC=43, NOW=44;
    static final String STORE="sync";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(STORE,MODE_PRIVATE);}
    static JobInfo.Builder builder(Context c,int id) {
        return new JobInfo.Builder(id,new ComponentName(c,PhoneSync.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
    }
    static JobScheduler jobs(Context c){return (JobScheduler)c.getSystemService(JOB_SCHEDULER_SERVICE);}
    static void watch(Context c){
        if(!prefs(c).contains("token"))return;
        jobs(c).schedule(builder(c,UPDATE).addTriggerContentUri(
            new JobInfo.TriggerContentUri(Calls.CONTENT_URI,JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS))
            .setTriggerContentUpdateDelay(3000).setTriggerContentMaxDelay(10000).build());
    }
    static void schedule(Context c){
        if(!prefs(c).contains("token"))return;
        watch(c);
        jobs(c).schedule(builder(c,PERIODIC).setPeriodic(15*60*1000).setPersisted(true).build());
        jobs(c).schedule(builder(c,NOW).setMinimumLatency(0).build());
    }
    static void unlink(Context c){
        prefs(c).edit().clear().apply();
        for(int id:new int[]{UPDATE,PERIODIC,NOW})jobs(c).cancel(id);
    }
    static Map<String,String> lines(Context c) {
        Map<String,String> lines=new LinkedHashMap<>();
        try(Cursor rows=c.getContentResolver().query(Calls.CONTENT_URI,new String[]{Calls.PHONE_ACCOUNT_ID},
            Calls.DATE+">?",new String[]{Long.toString(System.currentTimeMillis()-30L*86400000)},Calls.DATE+" DESC")){
            if(rows!=null)while(rows.moveToNext()){
                String id=rows.getString(0);
                if(id!=null&&!id.isEmpty())lines.put(id,"Line ending "+id.substring(Math.max(0,id.length()-5)));
            }
        }
        return lines;
    }
    private static synchronized boolean upload(Context c) {
        SharedPreferences p=prefs(c);
        String token=p.getString("token",null);
        if(token==null)return true;
        if(c.checkSelfPermission(Manifest.permission.READ_CALL_LOG)!=PackageManager.PERMISSION_GRANTED){
            p.edit().putString("message","Call permission required").apply();return false;
        }
        String line=p.getString("line","");
        long from=Math.max(p.getLong("from",Long.MAX_VALUE),System.currentTimeMillis()-30L*86400000);
        String where=Calls.DATE+">=?"+(line.isEmpty()?"":" AND "+Calls.PHONE_ACCOUNT_ID+"=?");
        String[] args=line.isEmpty()?new String[]{""+from}:new String[]{""+from,line};
        long cursor=p.getLong("cursor",from);
        boolean verified=p.getBoolean("verified",false);
        try(Cursor rows=c.getContentResolver().query(Calls.CONTENT_URI,
                new String[]{Calls.NUMBER,Calls.TYPE,Calls.DATE,Calls.DURATION,Calls.NUMBER_PRESENTATION},where,args,Calls.DATE+" ASC")){
            if(rows==null)throw new IOException();
            JSONArray batch=new JSONArray();
            while(rows.moveToNext()){
                String number=rows.getString(0);
                int type=rows.getInt(1);
                if(rows.getInt(4)!=Calls.PRESENTATION_ALLOWED||app.mangoleads.callbacks.Calls.key(number).isEmpty()||
                    (type!=Calls.INCOMING_TYPE&&type!=Calls.OUTGOING_TYPE&&type!=Calls.MISSED_TYPE))continue;
                long at=rows.getLong(2);
                if(at<=cursor)continue;
                batch.put(new JSONObject().put("at",at).put("seconds",rows.getLong(3)).put("phone",number)
                    .put("direction",type==Calls.MISSED_TYPE?"missed":type==Calls.INCOMING_TYPE?"in":"out"));
                cursor=at;
                if(batch.length()>=25){
                    send(c,token,batch,cursor);
                    verified=true;
                    batch=new JSONArray();
                }
            }
            if(batch.length()>0||!verified)send(c,token,batch,cursor);
            flushNotes(c,token);
            if(token.equals(p.getString("token","")))p.edit().putString("message","Last check · "+java.text.DateFormat.getTimeInstance().format(new Date())).apply();
            return true;
        }catch(Exception e){
            if(token.equals(p.getString("token","")))p.edit().putString("message","Sync delayed. Check connection and retry.").apply();
            return false;
        }
    }
    static void flushNotes(Context c,String token)throws Exception{
        SharedPreferences p=prefs(c);
        List<JSONObject> notes=new ArrayList<>();
        for(Map.Entry<String,?> item:p.getAll().entrySet()){
            if(item.getKey().startsWith("out:"))notes.add(new JSONObject((String)item.getValue()));
        }
        Collections.sort(notes,(a,b)->Long.compare(a.optLong("saved"),b.optLong("saved")));
        for(JSONObject note:notes){
            String ref=note.getString("ref");
            JSONObject result=post(c,token,new JSONObject().put("calls",new JSONArray()).put("inbox",note));
            if(!token.equals(p.getString("token","")))return;
            if(!result.optBoolean("saved")&&!result.has("problem"))throw new IOException();
            String label=result.optString("problem",result.optString("followup","Synced"));
            p.edit().remove("out:"+ref).putString("result:"+ref,label).apply();
        }
    }
    static void send(Context c,String token,JSONArray calls,long cursor)throws Exception{
        JSONObject response=post(c,token,new JSONObject().put("calls",calls));
        if(!response.has("added"))throw new IOException();
        SharedPreferences p=prefs(c);
        if(token.equals(p.getString("token","")))p.edit().putLong("cursor",cursor).putBoolean("verified",true).apply();
    }
    static JSONObject post(Context c,String token,JSONObject payload)throws Exception{
        SharedPreferences p=prefs(c);
        if(!token.equals(p.getString("token","")))throw new IOException();
        HttpURLConnection con=(HttpURLConnection)new URL("https://mangoleads.vercel.app/api/calls/sync").openConnection();
        try{
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(12000);con.setReadTimeout(30000);
            con.setRequestMethod("POST");con.setDoOutput(true);
            con.setRequestProperty("Content-Type","application/json");
            con.setRequestProperty("Authorization","Bearer "+token);
            try(OutputStream out=con.getOutputStream()){
                out.write(payload.toString().getBytes("UTF-8"));
            }
            int code=con.getResponseCode();
            if(!token.equals(p.getString("token","")))throw new IOException();
            if(code==401||code==403){
                p.edit().remove("token").putString("message","Device link expired. Pair again.").apply();
                throw new IOException();
            }
            if(payload.has("inbox") && (code==409||code==400))return new JSONObject().put("problem","Local only · check linked call in CRM");
            if(code!=200)throw new IOException();
            try(BufferedReader input=new BufferedReader(new InputStreamReader(con.getInputStream(),"UTF-8"))){
                return new JSONObject(input.readLine());
            }
        }finally{con.disconnect();}
    }
    final Map<Integer,Thread> tasks=new HashMap<>();
    @Override public boolean onStartJob(JobParameters params){
        int id=params.getJobId();
        Thread work=new Thread(()->{
            boolean ok=upload(getApplicationContext());
            Thread current=Thread.currentThread();
            new android.os.Handler(getMainLooper()).post(()->{
                if(tasks.get(id)!=current)return;
                tasks.remove(id);
                jobFinished(params,!ok&&id==NOW&&prefs(this).contains("token"));
                if(id==UPDATE||id==PERIODIC)watch(this);
            });
        });
        tasks.put(id,work);work.start();return true;
    }
    @Override public boolean onStopJob(JobParameters params){
        Thread work=tasks.remove(params.getJobId());
        if(work!=null)work.interrupt();
        return prefs(this).contains("token");
    }
}
