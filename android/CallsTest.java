package app.mangoleads.callbacks;
import java.util.*;
public final class CallsTest {
    public static void main(String[] args){
        Calls.Entry missed=new Calls.Entry("9810000000","Meera","line1",3,30,10);
        assert missed.category.equals("Missed") && missed.direction.equals("missed");
        assert missed.matchesLine("line1") && !missed.matchesLine("line2");
        assert missed.number.equals("+919810000000");
        assert new Calls.Entry("9810000000",null,null,1,30,3).category.equals("Connected");
        assert new Calls.Entry("9810000000",null,null,2,30,0).category.equals("Not connected");
        Calls c=new Calls();
        Map<String,Long> prefs=new HashMap<>();
        c.event("98100 00000",3,1,0);
        c.event("+91 9810000000",3,2,0);
        c.event("09810000000",2,3,0);
        c.event("Private",3,4,0);
        c.event("123*45#",3,5,0);
        List<Calls.Row> list=c.finish(prefs);
        assert list.size()==1 && list.get(0).count==2 && !list.get(0).done && list.get(0).attempts==1;
        c.event("+919810000000",2,6,17);
        assert c.finish(prefs).get(0).done;
        prefs.put("status:+919810000000",-7L);
        assert !c.finish(prefs).get(0).done;
        c.event("9810000000",1,8,31);
        assert c.finish(prefs).get(0).done;
        c.event("9810000000",3,9,0);
        assert !c.finish(prefs).get(0).done && c.finish(prefs).get(0).count==1;
        prefs.put("status:+919810000000",10L);
        assert c.finish(prefs).get(0).done;
        c.event("9810000000",3,11,0);
        assert !c.finish(prefs).get(0).done;
        c.manual("9800000000",12);
        assert c.finish(prefs).get(0).number.equals("9800000000");
        for(int i=0;i<200;i++) c.event("9700000"+(100+i),3,20+i,0);
        assert c.finish(prefs).size()==202;
        System.out.println("Callback queue tests passed");
    }
}
