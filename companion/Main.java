package app.mango.screen;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.*;

public class Main extends Activity {
  public void onCreate(Bundle b) {
    super.onCreate(b);
    LinearLayout root = new LinearLayout(this);
    root.setOrientation(LinearLayout.VERTICAL);
    root.setPadding(48, 120, 48, 70);
    TextView title = new TextView(this);
    title.setText("Monga Screen");
    title.setTextSize(28);
    root.addView(title);
    TextView intro = new TextView(this);
    intro.setText(
        "In Mango open Tools and copy your Monga address. Paste it below. Allow display over other"
            + " apps, then tap Start again.\n\n"
            + "Drag M to move. Tap to request one screenshot. Android saves it to Pictures/Monga,"
            + " where gallery backup may apply. Choose it in Mango after reviewing. Hold M to"
            + " stop.\n");
    intro.setTextSize(16);
    root.addView(intro);
    EditText site = new EditText(this);
    site.setHint("https://your-mango-site/");
    site.setText(getSharedPreferences("m", 0).getString("url", ""));
    root.addView(site);
    Button start = new Button(this);
    start.setText("Start floating Monga");
    start.setOnClickListener(
        v -> {
          Uri u = Uri.parse(site.getText().toString().trim());
          if (!"https".equals(u.getScheme()) || u.getHost() == null || u.getUserInfo() != null) {
            site.setError("Paste your HTTPS address");
            return;
          }
          getSharedPreferences("m", 0)
              .edit()
              .putString("url", "https://" + u.getAuthority() + "/?screen=1")
              .apply();
          if (!Settings.canDrawOverlays(this)) {
            startActivity(
                new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName())));
            return;
          }
          startForegroundService(new Intent(this, Bubble.class));
          moveTaskToBack(true);
        });
    root.addView(start);
    Button stop = new Button(this);
    stop.setText("Stop bubble");
    stop.setOnClickListener(v -> stopService(new Intent(this, Bubble.class)));
    root.addView(stop);
    ScrollView sc = new ScrollView(this);
    sc.addView(root);
    setContentView(sc);
  }
}
