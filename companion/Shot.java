package app.mango.screen;

import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Bundle;

public class Shot extends Activity {
  public void onCreate(Bundle b) {
    super.onCreate(b);
    if (b == null)
      startActivityForResult(
          getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(), 1);
  }

  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (result == RESULT_OK && data != null)
      startForegroundService(new Intent(this, Bubble.class).putExtra("result", data));
    finish();
  }
}
