package app.mangoleads.callbacks;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.text.*;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.util.concurrent.*;
import java.text.SimpleDateFormat;
import android.speech.RecognizerIntent;
import org.json.*;

public final class MainActivity extends Activity {
    static final int INK=0xff242622, GRAY=0xff666961, ORANGE=0xffac4606, PAPER=0xfff7f7f3;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    final Handler handler=new Handler(Looper.getMainLooper());
    final Runnable reload=()->refresh();
    final ContentObserver observer=new ContentObserver(handler){
        public void onChange(boolean self) {
            handler.removeCallbacks(reload);
            handler.postDelayed(reload,500);
        }
    };
    SharedPreferences prefs;
    TextView status, title;
    Button pending, completed, access;
    EditText search;
    ListView list;
    List<Calls.Row> all=Collections.emptyList(), shown=new ArrayList<>();
    boolean done, listening;
    int revision;
    final String[] names={"Missed","Connected","Not connected"};
    final Button[] kinds=new Button[3];
    final List<Calls.Entry> visible=new ArrayList<>();
    List<Calls.Entry> history=Collections.emptyList();
    String category="Missed";
    Calendar date=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
    Button day,callbacks;
    LinearLayout callbackTabs;
    boolean queue;
    EditText speechTarget;
    String dayOf(long at){
        SimpleDateFormat fmt=new SimpleDateFormat("d MMM yyyy",Locale.ENGLISH);
        fmt.setTimeZone(date.getTimeZone());
        return fmt.format(new Date(at));
    }
    String timeOf(long at){
        SimpleDateFormat fmt=new SimpleDateFormat("h:mm a",Locale.ENGLISH);
        fmt.setTimeZone(date.getTimeZone());
        return fmt.format(new Date(at));
    }

    int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    GradientDrawable shape(int color,int radius){
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(color); bg.setCornerRadius(dp(radius));
        return bg;
    }
    LinearLayout layout(boolean horizontal){
        LinearLayout v=new LinearLayout(this);
        v.setOrientation(horizontal?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
        v.setGravity(Gravity.CENTER_VERTICAL);
        return v;
    }
    void stretch(LinearLayout row,View view){row.addView(view,new LinearLayout.LayoutParams(0,-2,1));}
    TextView label(String text,int size,int color,boolean bold){
        TextView v=new TextView(this);
        v.setText(text); v.setTextSize(size); v.setTextColor(color);
        if(bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        return v;
    }
    Button button(String text, Runnable action){
        Button b=new Button(this);
        b.setAllCaps(false); b.setText(text); b.setTextSize(14); b.setTextColor(ORANGE);
        b.setPadding(dp(8),dp(4),dp(8),dp(4)); b.setMinHeight(dp(48)); b.setMinWidth(0);
        b.setBackground(shape(0xffffefe1,12)); b.setElevation(0);
        b.setOnClickListener(v->action.run());
        return b;
    }
    void toast(String value){Toast.makeText(this,value,Toast.LENGTH_LONG).show();}
    public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getSharedPreferences("callbacks",MODE_PRIVATE);
        LinearLayout root=layout(false);
        root.setGravity(Gravity.TOP); root.setBackgroundColor(PAPER);
        root.setFitsSystemWindows(true);
        LinearLayout body=layout(false);
        body.setGravity(Gravity.TOP); body.setPadding(dp(14),dp(10),dp(14),0);
        root.addView(body,new LinearLayout.LayoutParams(-1,-1));
        LinearLayout top=layout(true);
        stretch(top,label("Mango Calls",23,INK,true));
        top.addView(button("Sync",this::sync));
        top.addView(button("CRM",()->crm(null)));
        body.addView(top);
        LinearLayout dates=layout(true);
        day=button("Today",()->{
            DatePickerDialog picker=new DatePickerDialog(this,(v,y,m,d)->{
                date.set(y,m,d);queue=false;filter();list.setSelection(0);
            },date.get(Calendar.YEAR),date.get(Calendar.MONTH),date.get(Calendar.DAY_OF_MONTH));
            picker.getDatePicker().setMinDate(System.currentTimeMillis()-Calls.WINDOW);
            picker.getDatePicker().setMaxDate(System.currentTimeMillis()+86400000);
            picker.show();
        });
        stretch(dates,day);
        dates.addView(button("Today",()->{date.setTimeInMillis(System.currentTimeMillis());queue=false;filter();list.setSelection(0);}));
        callbacks=button("Callbacks",()->{queue=!queue;filter();list.setSelection(0);});
        dates.addView(callbacks);
        body.addView(dates);
        title=label("Missed calls",19,INK,true);
        title.setPadding(0,dp(14),0,dp(4)); body.addView(title);
        status=label("Checking call history…",13,GRAY,false);
        status.setPadding(0,0,0,dp(8)); body.addView(status);
        access=button("Allow call history",this::permission);
        body.addView(access);
        LinearLayout tools=layout(true);
        search=new EditText(this); search.setHint("Name or number"); search.setTextColor(INK);
        search.setHintTextColor(GRAY); search.setInputType(InputType.TYPE_CLASS_TEXT);
        search.setTextSize(16); search.setSingleLine(true);
        search.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(Editable s){filter();}
        });
        stretch(tools,search);
        tools.addView(button("+ Add",this::manual));
        tools.addView(button("Refresh",this::refresh));
        body.addView(tools);
        LinearLayout categories=layout(true);
        for(int i=0;i<3;i++){
            final int k=i;
            kinds[i]=button(names[i],()->{queue=false;category=names[k];filter();list.setSelection(0);});
            kinds[i].setTextSize(12);
            stretch(categories,kinds[i]);
        }
        body.addView(categories);
        LinearLayout tabs=layout(true);
        callbackTabs=tabs;
        pending=button("Pending",()->{done=false;filter();list.setSelection(0);});
        completed=button("Done",()->{done=true;filter();list.setSelection(0);});
        stretch(tabs,pending); stretch(tabs,completed); body.addView(tabs);
        list=new ListView(this); list.setDivider(null); list.setDividerHeight(dp(9));
        list.setPadding(0,dp(10),0,dp(12)); list.setClipToPadding(false);
        list.setAdapter(new BaseAdapter(){
            public int getCount(){return queue?shown.size():visible.size();}
            public Object getItem(int i){return queue?shown.get(i):visible.get(i);}
            public long getItemId(int i){return i;}
            public View getView(int i,View old,ViewGroup parent){return queue?card(shown.get(i)):eventCard(visible.get(i));}
        });
        body.addView(list,new LinearLayout.LayoutParams(-1,0,1));
        TextView empty=label("No matching calls",15,GRAY,false);
        empty.setGravity(Gravity.CENTER); body.addView(empty,new LinearLayout.LayoutParams(-1,0,1));
        list.setEmptyView(empty);
        setContentView(root);
    }
    boolean granted(){return checkSelfPermission(Manifest.permission.READ_CALL_LOG)==PackageManager.PERMISSION_GRANTED;}
    void sync(){
        if(!granted()){permission();return;}
        SharedPreferences link=PhoneSync.prefs(this);
        if(link.contains("token")){
            new AlertDialog.Builder(this).setTitle("Business phone sync")
              .setMessage(link.getString("message","Pairing…")+"\n"+link.getString("label","")+"\nDisconnect here and revoke the device in Mango to stop access.")
              .setNeutralButton("Disconnect",(d,w)->PhoneSync.unlink(this))
              .setPositiveButton("Sync now",(d,w)->PhoneSync.schedule(this))
              .setNegativeButton("Close",null).show();
            return;
        }
        Map<String,String> lines;
        try{lines=PhoneSync.lines(this);}catch(RuntimeException e){toast("Cannot read SIM details.");return;}
        lines.put("","All lines · business-only phone");
        final List<String> ids=new ArrayList<>(lines.keySet());
        Spinner picker=new Spinner(this);
        picker.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,new ArrayList<>(lines.values())));
        EditText input=new EditText(this);
        input.setHint("Paste device key from CRM → Calls");
        input.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        LinearLayout form=layout(false);form.setPadding(dp(18),0,dp(18),0);
        form.addView(picker);form.addView(input);
        new AlertDialog.Builder(this).setTitle("Link business line")
            .setMessage("Choose a business line you recognise. New SIM call numbers, directions, times and durations will sync in the background to the linked Mango workspace and its team. Review and save call notes separately to share them with your CRM team. No recordings. Only use All lines on a business-only phone.")
            .setView(form).setNegativeButton("Cancel",null)
            .setPositiveButton("Enable sync",(d,w)->{
                String token=input.getText().toString().trim();
                if(!token.matches("[-a-f0-9]{36}[.][-a-f0-9]{36}[.][a-f0-9]{48}[.][a-f0-9]{64}")){toast("Check the device key.");return;}
                String id=ids.get(picker.getSelectedItemPosition());
                link.edit().clear().putString("token",token).putLong("from",System.currentTimeMillis()).putString("line",id).putString("label",lines.get(id)).apply();
                PhoneSync.schedule(this);
                toast("Pairing started. Tap Sync to check status.");
            }).show();
    }
    void permission(){
        new AlertDialog.Builder(this).setTitle("Use this phone’s call history?")
          .setMessage("Mango Calls reads the last 30 days of SIM calls to show missed, connected and unanswered calls. History stays on this device unless you enable business sync or share a number using CRM. You can also add numbers manually.")
          .setNegativeButton("Cancel",null).setNeutralButton("App settings",(d,w)->startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))))
          .setPositiveButton("Continue",(d,w)->requestPermissions(new String[]{Manifest.permission.READ_CALL_LOG},1)).show();
    }
    public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(!granted())toast("Call history unavailable. Use + Add or check App settings.");
        refresh();
    }
    protected void onResume(){super.onResume();refresh();}
    protected void onPause(){
        if(listening){getContentResolver().unregisterContentObserver(observer);listening=false;}
        handler.removeCallbacks(reload); super.onPause();
    }
    protected void onDestroy(){revision++;worker.shutdownNow();super.onDestroy();}
    void refresh(){
        if(isDestroyed())return;
        int ticket=++revision;
        boolean read=granted();
        if(read && !listening){
            try{getContentResolver().registerContentObserver(CallLog.Calls.CONTENT_URI,true,observer);listening=true;}
            catch(SecurityException ignored){}
        }
        worker.execute(()->{
            Calls calls=new Calls();
            List<Calls.Entry> entries=new ArrayList<>();
            String selectedLine=PhoneSync.prefs(this).getString("line","");
            long since=System.currentTimeMillis()-Calls.WINDOW;
            boolean success=false;
            if(read){
                try(Cursor c=getContentResolver().query(CallLog.Calls.CONTENT_URI,
                    new String[]{"number","type","date","duration","presentation",CallLog.Calls.CACHED_NAME,CallLog.Calls.PHONE_ACCOUNT_ID},
                    "date >= ? AND type IN (1,2,3)",new String[]{Long.toString(since)},"date ASC")){
                    if(c!=null){
                        while(c.moveToNext()){
                            if(c.getInt(4)!=CallLog.Calls.PRESENTATION_ALLOWED)continue;
                            Calls.Entry row=new Calls.Entry(c.getString(0),c.getString(5),c.getString(6),c.getInt(1),c.getLong(2),c.getLong(3));
                            if(row.number.isEmpty()||!row.matchesLine(selectedLine))continue;
                            entries.add(row);
                            calls.event(c.getString(0),c.getInt(1),c.getLong(2),c.getLong(3));
                        }
                        success=true;
                    }
                }catch(RuntimeException ignored){calls=new Calls();entries.clear();}
            }
            Map<String,?> saved=prefs.getAll();
            SharedPreferences.Editor cleanup=prefs.edit();
            for(Map.Entry<String,?> entry:saved.entrySet()){
                if(!(entry.getValue() instanceof Long))continue;
                long at=(Long)entry.getValue();
                if(Math.abs(at)<since){cleanup.remove(entry.getKey());continue;}
                if(entry.getKey().startsWith("manual:"))calls.manual(entry.getKey().substring(7),at);
            }
            cleanup.apply();
            final List<Calls.Row> rows=calls.finish(saved);
            final boolean ok=success;
            runOnUiThread(()->{
                if(ticket!=revision || isDestroyed())return;
                all=rows;Collections.reverse(entries);history=entries;
                access.setVisibility(ok?View.GONE:View.VISIBLE);
                status.setText(ok?"Tap a number for its inbox · 30 days · IST":"Manual mode · Allow call history on the phone receiving calls, or paste a number with + Add.");
                filter();
            });
        });
    }
    void filter(){
        if(list==null)return;
        day.setText(dayOf(date.getTimeInMillis()));
        callbacks.setText(queue?"Call log":"Callbacks");
        callbackTabs.setVisibility(queue?View.VISIBLE:View.GONE);
        String term=search.getText().toString().trim().toLowerCase(Locale.ROOT);
        int[] totals=new int[3];
        visible.clear();
        Calendar eventDay=(Calendar)date.clone();
        for(Calls.Entry e:history){
            eventDay.setTimeInMillis(e.at);
            if(eventDay.get(Calendar.YEAR)!=date.get(Calendar.YEAR)||eventDay.get(Calendar.DAY_OF_YEAR)!=date.get(Calendar.DAY_OF_YEAR))continue;
            if(!(e.number.contains(term)||displayName(e).toLowerCase(Locale.ROOT).contains(term)))continue;
            for(int i=0;i<3;i++)if(names[i].equals(e.category))totals[i]++;
            if(category.equals(e.category))visible.add(e);
        }
        for(int i=0;i<3;i++){
            boolean current=!queue&&names[i].equals(category);
            kinds[i].setText(names[i]+"\n"+totals[i]);
            kinds[i].setTextColor(current?Color.WHITE:INK);
            kinds[i].setBackground(shape(current?INK:Color.WHITE,10));
        }
        String query=search.getText().toString().replaceAll("[^0-9]","");
        int count=0;
        shown.clear();
        for(Calls.Row r:all){
            if(!r.done)count++;
            if(r.done==done && (Calls.key(r.number).contains(query)||r.number.contains(query)))shown.add(r);
        }
        title.setText(count==0?"No callbacks pending":count+" to call back");
        pending.setText("Pending ("+count+")"); completed.setText("Done ("+(all.size()-count)+")");
        pending.setBackground(shape(done?PAPER:INK,12)); completed.setBackground(shape(done?INK:PAPER,12));
        pending.setTextColor(done?GRAY:Color.WHITE); completed.setTextColor(done?Color.WHITE:GRAY);
        if(!queue)title.setText(category+" · "+visible.size());
        ((BaseAdapter)list.getAdapter()).notifyDataSetChanged();
    }
    void manual(){
        EditText input=new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_PHONE); input.setHint("Phone number");
        if(!Calls.key(search.getText().toString()).isEmpty())input.setText(search.getText());
        new AlertDialog.Builder(this).setTitle("Add callback").setView(input)
          .setNegativeButton("Cancel",null).setPositiveButton("Add",(d,w)->{
              String n=input.getText().toString().trim();
              if(Calls.key(n).isEmpty()){toast("Enter a valid phone number.");return;}
              prefs.edit().putLong("manual:"+n.replaceAll("[ ().-]",""),System.currentTimeMillis()).apply();
              queue=true;search.setText("");done=false;refresh();list.setSelection(0);
          }).show();
    }
    View card(Calls.Row r){
        LinearLayout box=layout(false);
        box.setPadding(dp(14),dp(12),dp(14),dp(12)); box.setBackground(shape(Color.WHITE,15));
        LinearLayout line=layout(true);
        TextView n=label(r.number,18,INK,true); n.setOnClickListener(v->{for(Calls.Entry e:history)if(e.number.equals(Calls.key(r.number))){inbox(e);return;}crm(r.number);});
        stretch(line,n);
        line.addView(label(r.count+" missed",13,ORANGE,true)); box.addView(line);
        String when=new SimpleDateFormat("d MMM · h:mm a",Locale.getDefault()).format(new Date(r.missed));
        TextView date=label(when+(r.connected>0?" · Connected":r.attempts>0?" · Tried "+r.attempts+" times":""),13,GRAY,false);
        date.setPadding(0,dp(3),0,dp(10)); box.addView(date);
        LinearLayout buttons=layout(true);
        Button dial=button("Call back",()->{
            try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",r.number,null)));}
            catch(ActivityNotFoundException e){toast("No dialer found.");}
        });
        dial.setBackground(shape(0xff226747,12)); dial.setTextColor(Color.WHITE);
        stretch(buttons,dial);
        Button crm=button("CRM",()->crm(r.number));
        crm.setBackground(shape(Color.WHITE,12));stretch(buttons,crm);
        stretch(buttons,button(r.done?"Reopen":"Done",()->{
            long now=System.currentTimeMillis();
            prefs.edit().putLong("status:"+Calls.key(r.number),r.done?-now:now).apply();
            r.done=!r.done;filter();
        }));
        box.addView(buttons); return box;
    }
    String displayName(Calls.Entry e){
        SharedPreferences p=PhoneSync.prefs(this);
        return p.contains("token")?p.getString("alias:"+e.number,e.name):prefs.getString("alias:"+e.number,e.name);
    }
    void dial(String n){
        try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",n,null)));}
        catch(ActivityNotFoundException e){toast("No dialer found.");}
    }
    View eventCard(Calls.Entry e){
        LinearLayout box=layout(false);
        box.setPadding(dp(14),dp(12),dp(14),dp(12));
        box.setBackground(shape(Color.WHITE,14));
        LinearLayout top=layout(true);
        LinearLayout person=layout(false);
        String name=displayName(e);
        if(!name.isEmpty())person.addView(label(name,16,INK,true));
        person.addView(label(e.number,17,ORANGE,true));
        person.addView(label(timeOf(e.at)+" · "+(e.direction.equals("out")?"Outgoing":"Incoming")+" · "+e.seconds+"s",12,GRAY,false));
        stretch(top,person);
        Button call=button("Call again",()->dial(e.number));
        call.setBackground(shape(0xff186748,12));call.setTextColor(Color.WHITE);
        top.addView(call);box.addView(top);
        box.setOnClickListener(v->inbox(e));
        LinearLayout tools=layout(true);
        stretch(tools,button("Inbox",()->inbox(e)));
        stretch(tools,button("WhatsApp",()->{
            try {startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://wa.me/"+e.number.replace("+",""))));}
            catch(ActivityNotFoundException ex){toast("Open WhatsApp manually.");}
        }));
        stretch(tools,button("CRM",()->crm(e.number)));
        tools.setPadding(0,dp(10),0,0);box.addView(tools);
        return box;
    }
    void dictate(EditText field){
        Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT,"Describe the conversation");
        speechTarget=field;
        try {startActivityForResult(intent,60);}
        catch(ActivityNotFoundException ex){speechTarget=null;toast("Voice typing unavailable. Use the keyboard.");}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=60)return;
        EditText field=speechTarget;speechTarget=null;
        if(result!=RESULT_OK||data==null||field==null)return;
        ArrayList<String> lines=data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if(lines!=null&&!lines.isEmpty())field.append((field.length()>0?" ":"")+lines.get(0));
    }
    void inbox(Calls.Entry e){
        SharedPreferences link=PhoneSync.prefs(this);
        String token=link.getString("token","");
        boolean share=!token.isEmpty() && e.at>=link.getLong("from",Long.MAX_VALUE)
            && e.matchesLine(link.getString("line",""));
        SharedPreferences store=share?link:prefs;
        String key="thread:"+e.number;
        ScrollView scroll=new ScrollView(this);
        LinearLayout view=layout(false);view.setPadding(dp(18),dp(10),dp(18),dp(10));
        scroll.addView(view);
        view.addView(label(e.category+" · "+dayOf(e.at)+" · "+timeOf(e.at)+" IST",13,GRAY,false));
        EditText name=new EditText(this);name.setSingleLine(true);name.setHint("Customer name");
        name.setText(store.getString("alias:"+e.number,e.name));
        name.setFilters(new InputFilter[]{new InputFilter.LengthFilter(120)});
        view.addView(name);
        view.addView(label(share?"Review before saving. The name and note will be shared with your CRM team.":"Local only. Sync a business line for new calls to share notes.",13,ORANGE,false));
        EditText note=new EditText(this);note.setMinLines(3);note.setGravity(Gravity.TOP);
        note.setHint("What did you discuss? Price, product, next step…");
        note.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4000)});
        view.addView(note);
        view.addView(button("Dictate note",()->dictate(note)));
        view.addView(label("Uses your phone's speech service. Check the transcript before saving.",12,GRAY,false));
        final String[] options={"auto","callback","quote","meeting","note"};
        Spinner next=new Spinner(this);
        next.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,
            new String[]{"Suggest from note","Call again","Send quotation","Arrange demo / meeting","Note only"}));
        final Calendar due=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
        long[] at={0};
        Button reminder=button("Set reminder · business default",()->{});
        reminder.setOnClickListener(v->{
            DatePickerDialog picker=new DatePickerDialog(this,(pick,y,m,d)->{
                new TimePickerDialog(this,(clock,h,min)->{
                    due.set(y,m,d,h,min,0);
                    if(due.getTimeInMillis()<=System.currentTimeMillis()){toast("Choose a future time.");return;}
                    at[0]=due.getTimeInMillis();
                    reminder.setText(dayOf(at[0])+" · "+timeOf(at[0])+" IST");
                },due.get(Calendar.HOUR_OF_DAY),due.get(Calendar.MINUTE),false).show();
            },due.get(Calendar.YEAR),due.get(Calendar.MONTH),due.get(Calendar.DAY_OF_MONTH));
            picker.show();
        });
        if(share){view.addView(next);view.addView(reminder);}
        view.addView(label("Recent notes on this phone",15,INK,true));
        JSONArray messages;
        try{messages=new JSONArray(store.getString(key,"[]"));}catch(JSONException bad){messages=new JSONArray();}
        final JSONArray thread=messages;
        for(int i=thread.length()-1;i>=0;i--){
            JSONObject n=thread.optJSONObject(i);if(n==null)continue;
            String ref=n.optString("ref");
            String state=store.getString("result:"+ref,store.contains("out:"+ref)?"Queued":"On this phone");
            TextView bubble=label(dayOf(n.optLong("saved"))+" · "+timeOf(n.optLong("saved"))+" · "+state+"\n"+n.optString("body"),14,INK,false);
            bubble.setPadding(dp(10),dp(8),dp(10),dp(8));
            bubble.setBackground(shape(i%2==0?0xffedf7ef:PAPER,10));
            view.addView(bubble);
        }
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Inbox · "+e.number)
          .setView(scroll).setNegativeButton("Close",null).setPositiveButton(share?"Save to CRM":"Save locally",null).create();
        dialog.setOnDismissListener(d->{if(speechTarget==note)speechTarget=null;});
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String body=note.getText().toString().trim();
            if(body.isEmpty()){note.setError("Write or dictate a note");return;}
            if(share&&!token.equals(link.getString("token",""))){toast("Phone link changed. Reopen the inbox.");return;}
            try{
                String ref=UUID.randomUUID().toString();
                String alias=name.getText().toString().trim();
                JSONObject n=new JSONObject().put("ref",ref).put("phone",e.number).put("at",e.at)
                     .put("direction",e.direction).put("body",body).put("name",alias)
                     .put("choice",options[next.getSelectedItemPosition()]).put("due",at[0]).put("saved",System.currentTimeMillis());
                thread.put(n);
                SharedPreferences.Editor edit=store.edit().putString("alias:"+e.number,alias);
                if(thread.length()>50){
                    JSONObject old=thread.optJSONObject(0);thread.remove(0);
                    if(old!=null)edit.remove("result:"+old.optString("ref"));
                }
                edit.putString(key,thread.toString());
                if(share)edit.putString("out:"+ref,n.toString());
                edit.apply();
                if(share)PhoneSync.schedule(this);
                toast(share?"Queued. Reopen the inbox to check sync.":"Saved on this phone.");
                dialog.dismiss();filter();
            }catch(JSONException err){toast("Could not save note.");}
        });
    }
    void crm(String number){
        String url="https://mangoleads.vercel.app/";
        if(number!=null)url+="#callback="+Uri.encode(number);
        Intent view=new Intent(Intent.ACTION_VIEW,Uri.parse(url));
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle extras=new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION",null);
        extras.putInt("android.support.customtabs.extra.TOOLBAR_COLOR",0xfffff9ed);
        view.putExtras(extras);
        try{startActivity(view);}catch(ActivityNotFoundException e){toast("Install a browser to open Mango.");}
    }
}
