package app.mangoleads.crm;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

public final class MainActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Browser-owned authentication keeps Google sign-in out of embedded WebViews.
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse("https://mangoleads.vercel.app/"));
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        extras.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", 0xfffff9ed);
        view.putExtras(extras);
        try {
            startActivity(view);
        } catch (ActivityNotFoundException unavailable) {
            Toast.makeText(this, "Install a web browser to open Mango.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
