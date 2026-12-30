import React from 'react';

/** One broken part must not leave a blank page: say what happened and offer a way back. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error('WISE page error:', err); }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="min-h-[100dvh] flex flex-col items-center justify-center gap-5 px-6 text-center bg-[#fbf7f0] text-[#2a0a17]" style={{ fontFamily: "'Kanit', sans-serif" }}>
        <p className="wl-latin text-[34px] font-extrabold text-[#630330]">WISE<span className="text-[#D4AF37]">.</span></p>
        <div>
          <p className="text-[18px] font-medium">หน้านี้เปิดไม่สำเร็จ</p>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#6e5560]">กรุณาตรวจสอบอินเทอร์เน็ต แล้วโหลดหน้านี้ใหม่<br />This page could not be opened. Please check your connection and reload.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button onClick={() => window.location.reload()} className="min-h-[48px] px-6 rounded-full bg-[#630330] text-white text-[15.5px]">โหลดใหม่ · Reload</button>
          <button onClick={() => window.location.replace(window.location.pathname)} className="min-h-[48px] px-6 rounded-full border border-[#e6d9c4] bg-white text-[15.5px]">หน้าแรก · Home</button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
