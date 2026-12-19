package app.mango.screen;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.*;
import android.media.*;
import android.media.projection.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.DisplayMetrics;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class Bubble extends Service {
  private WindowManager wm;
  private TextView view;
  private MediaProjection projection;
  private ImageReader frames;
  private VirtualDisplay display;
  private Notification notification;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  private boolean saving;

  public IBinder onBind(Intent i) {
    return null;
  }

  private void foreground(boolean shot) {
    int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
    if (shot) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
    if (type == 0) startForeground(7, notification);
    else startForeground(7, notification, type);
  }

  public void onCreate() {
    super.onCreate();
    getSystemService(NotificationManager.class)
        .createNotificationChannel(
            new NotificationChannel("review", "Monga", NotificationManager.IMPORTANCE_LOW));
    PendingIntent stop =
        PendingIntent.getService(
            this,
            1,
            new Intent(this, Bubble.class).setAction("stop"),
            PendingIntent.FLAG_IMMUTABLE);
    notification =
        new Notification.Builder(this, "review")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle("Monga screen shortcut")
            .setContentText("Tap this notification to stop")
            .setContentIntent(stop)
            .setOngoing(true)
            .build();
    foreground(false);
    wm = getSystemService(WindowManager.class);
    view = new TextView(this);
    view.setText("M");
    view.setTextSize(23);
    view.setGravity(Gravity.CENTER);
    view.setTextColor(Color.WHITE);
    GradientDrawable bg = new GradientDrawable();
    bg.setShape(GradientDrawable.OVAL);
    bg.setColor(0xffd9570b);
    view.setBackground(bg);
    int size = (int) (54 * getResources().getDisplayMetrics().density);
    WindowManager.LayoutParams p =
        new WindowManager.LayoutParams(
            size,
            size,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT);
    p.gravity = Gravity.LEFT | Gravity.TOP;
    p.x = 12;
    p.y = 300;
    view.setOnTouchListener(
        new View.OnTouchListener() {
          float x, y;
          int left, top;
          boolean moved;

          public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
              case MotionEvent.ACTION_DOWN:
                x = e.getRawX();
                y = e.getRawY();
                left = p.x;
                top = p.y;
                moved = false;
                break;
              case MotionEvent.ACTION_MOVE:
                float dx = e.getRawX() - x, dy = e.getRawY() - y;
                if (Math.hypot(dx, dy) > 12) moved = true;
                if (moved) {
                  p.x = Math.max(0, left + (int) dx);
                  p.y = Math.max(0, top + (int) dy);
                  wm.updateViewLayout(v, p);
                }
                break;
              case MotionEvent.ACTION_UP:
                if (!moved) {
                  if (e.getEventTime() - e.getDownTime() > 700) stopSelf();
                  else if (!saving && projection == null)
                    startActivity(
                        new Intent(Bubble.this, Shot.class)
                            .addFlags(
                                Intent.FLAG_ACTIVITY_NEW_TASK
                                    | Intent.FLAG_ACTIVITY_MULTIPLE_TASK));
                }
            }
            return true;
          }
        });
    try {
      wm.addView(view, p);
    } catch (RuntimeException denied) {
      stopSelf();
    }
  }

  public int onStartCommand(Intent i, int flags, int id) {
    if ("stop".equals(i.getAction())) {
      stopSelf();
      return START_NOT_STICKY;
    }
    Intent result = i.getParcelableExtra("result");
    if (result != null && projection == null && !saving) {
      try {
        capture(result);
      } catch (RuntimeException e) {
        finishCapture();
        message("Capture unavailable. Use a manual screenshot.");
      }
    }
    return START_NOT_STICKY;
  }

  private void capture(Intent result) {
    foreground(true);
    view.setVisibility(View.INVISIBLE);
    MediaProjection current =
        getSystemService(MediaProjectionManager.class)
            .getMediaProjection(Activity.RESULT_OK, result);
    projection = current;
    current.registerCallback(
        new MediaProjection.Callback() {
          public void onStop() {
            if (projection == current) finishCapture();
          }
        },
        main);
    DisplayMetrics m = new DisplayMetrics();
    wm.getDefaultDisplay().getRealMetrics(m);
    int w = m.widthPixels, h = m.heightPixels;
    frames = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 2);
    display =
        current.createVirtualDisplay(
            "Monga frame",
            w,
            h,
            m.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            frames.getSurface(),
            null,
            main);
    frames.setOnImageAvailableListener(
        reader -> {
          if (current != projection) return;
          Bitmap copy;
          try (Image image = reader.acquireLatestImage()) {
            if (image == null) return;
            Image.Plane plane = image.getPlanes()[0];
            int stride = plane.getRowStride() / plane.getPixelStride();
            Bitmap padded = Bitmap.createBitmap(stride, h, Bitmap.Config.ARGB_8888);
            padded.copyPixelsFromBuffer(plane.getBuffer());
            copy = Bitmap.createBitmap(padded, 0, 0, w, h);
            if (copy != padded) padded.recycle();
          } catch (RuntimeException ex) {
            finishCapture();
            message("Frame unavailable");
            return;
          }
          saving = true;
          finishCapture();
          worker.execute(() -> save(copy));
        },
        main);
    main.postDelayed(
        () -> {
          if (projection == current) {
            finishCapture();
            message("Capture timed out");
          }
        },
        6000);
  }

  private void save(Bitmap bitmap) {
    ContentResolver resolver = getContentResolver();
    Uri target = null;
    try {
      ContentValues values = new ContentValues();
      values.put(
          MediaStore.Images.Media.DISPLAY_NAME, "Monga-" + System.currentTimeMillis() + ".jpg");
      values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
      values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Monga");
      values.put(MediaStore.Images.Media.IS_PENDING, 1);
      target = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
      try (OutputStream out = resolver.openOutputStream(target)) {
        if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 93, out)) throw new IOException();
      }
      values.clear();
      values.put(MediaStore.Images.Media.IS_PENDING, 0);
      resolver.update(target, values, null, null);
      main.post(
          () -> {
            saving = false;
            if (!view.isAttachedToWindow()) return;
            message("Saved in Pictures/Monga. Choose screenshot to review.");
            try {
              startActivity(
                  new Intent(
                          Intent.ACTION_VIEW,
                          Uri.parse(getSharedPreferences("m", 0).getString("url", "")))
                      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (ActivityNotFoundException e) {
              message("Open Mango in your browser.");
            }
          });
    } catch (Exception e) {
      if (target != null) resolver.delete(target, null, null);
      main.post(
          () -> {
            saving = false;
            message("Could not save the screenshot");
          });
    } finally {
      bitmap.recycle();
    }
  }

  private void message(String s) {
    Toast.makeText(this, s, Toast.LENGTH_LONG).show();
  }

  private void finishCapture() {
    MediaProjection old = projection;
    projection = null;
    if (display != null) display.release();
    display = null;
    if (frames != null) frames.close();
    frames = null;
    if (old != null) old.stop();
    view.setVisibility(View.VISIBLE);
    foreground(false);
  }

  public void onDestroy() {
    if (projection != null) finishCapture();
    if (view.isAttachedToWindow()) wm.removeView(view);
    worker.shutdown();
    main.removeCallbacksAndMessages(null);
    super.onDestroy();
  }
}
