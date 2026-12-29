package com.packinglab.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // 구형 WebView에서 상태바·내비게이션 바 뒤에 비치는 배경을 풍경색으로 (Capacitor가 단색으로 바꾼 뒤에 다시 적용)
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) getWindow().getDecorView().setBackgroundResource(R.drawable.window_bg);
    }
}
