package app.mangoleads.callbacks;

import java.util.*;

// Call events must arrive oldest first. Keep outcomes tied to a specific miss.
final class Calls {
    static final int IN=1, OUT=2, MISSED=3;
    static final long WINDOW=30L*24*60*60*1000;
    static final class Entry {
        final String number, name, line, category, direction;
        final long at, seconds;
        Entry(String number,String name,String line,int type,long at,long seconds){
            this.number=key(number);
            this.name=name==null?"":name;
            this.line=line==null?"":line;
            this.at=at;
            this.seconds=seconds;
            category=type==MISSED?"Missed":seconds>0?"Connected":"Not connected";
            direction=type==MISSED?"missed":type==IN?"in":"out";
        }
        boolean matchesLine(String filter){return filter.isEmpty() || filter.equals(line);}
    }
    static final class Row {
        String number;
        long missed, connected;
        int count, attempts;
        boolean done;
    }
    final Map<String,Row> rows=new HashMap<>();
    static String key(String raw) {
        if(raw==null || !raw.matches("[+0-9 ().-]+")) return "";
        String n=raw.replaceAll("[ ().-]","");
        if(!n.matches("[+]?\\d{6,15}")) return "";
        if(n.matches("0?[6-9]\\d{9}")) return "+91"+n.substring(n.length()-10);
        if(n.matches("91[6-9]\\d{9}")) return "+"+n;
        return n;
    }
    void event(String raw,int type,long time,long seconds){
        String k=key(raw);
        if(k.isEmpty()) return;
        Row r=rows.get(k);
        if(type==MISSED){
            if(r==null || r.connected>0){
                r=new Row();
                r.number=raw.replaceAll("[ ().-]","");
                rows.put(k,r);
            }
            r.count++;
            r.missed=time;
        } else if(r!=null && time>r.missed && (type==IN || type==OUT)){
            if(type==OUT) r.attempts++;
            if(seconds>0) r.connected=time;
        }
    }
    void manual(String raw,long at){
        Row r=rows.get(key(raw));
        if(r==null || at>Math.max(r.missed,r.connected)) event(raw,MISSED,at,0);
    }
    List<Row> finish(Map<String,?> preferences){
        List<Row> list=new ArrayList<>(rows.values());
        for(Row r:list){
            String k=key(r.number);
            Object outcome=preferences.get("status:"+k);
            long stamp=outcome instanceof Long ? (Long)outcome : 0L;
            r.done=stamp>=r.missed || (r.connected>0 && -stamp<r.connected);
        }
        Collections.sort(list,(a,b)->Long.compare(b.missed,a.missed));
        return list;
    }
}
