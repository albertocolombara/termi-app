from pathlib import Path
p=Path("node_modules/@shopify/react-native-skia/cpp/api/JsiSkCanvas.h")
s=p.read_text().replace("#include <memory>","#include <memory>\n#include <atomic>\n#include <dlfcn.h>\n#include <android/log.h>")
marker="  JSI_HOST_FUNCTION(drawImageRect) {"
helper="""
  struct QaDraw {
    SkCanvas* canvas;
    SkImage* image;
    const SkRect& src;
    const SkRect& dst;
    SkPaint* paint;
    SkCanvas::SrcRectConstraint constraint;
    std::string layer;
    unsigned serial;
  };
  __attribute__((noinline)) static void qaDrawImpl(QaDraw& ctx) {
    void* pc=__builtin_return_address(0);
    Dl_info info{};
    dladdr(pc,&info);
    __android_log_print(4,"M35Draw","serial=%u layer=%s image=%u w=%d h=%d pc=%lx",
      ctx.serial,ctx.layer.c_str(),ctx.image->uniqueID(),ctx.image->width(),ctx.image->height(),
      (unsigned long)((uintptr_t)pc-(uintptr_t)info.dli_fbase));
    ctx.canvas->drawImageRect(ctx.image,ctx.src,ctx.dst,SkSamplingOptions(),ctx.paint,ctx.constraint);
  }
  template<size_t I> __attribute__((noinline)) static void qaSlot(QaDraw& ctx) {
    volatile unsigned distinct = I;
    qaDrawImpl(ctx);
    (void)distinct;
  }
  template<size_t... I> static void qaDispatch(QaDraw& ctx,std::index_sequence<I...>) {
    using Fn=void(*)(QaDraw&);
    static constexpr Fn slots[]={&qaSlot<I>...};
    slots[ctx.serial % sizeof...(I)](ctx);
  }
"""
assert s.count(marker)==1
s=s.replace(marker,helper+marker)
anchor="    _canvas->drawImageRect(image, *src, *dest, SkSamplingOptions(), paint.get(),"
assert s.count(anchor)==1
s=s.replace(anchor,"""
    if(count==6 && arguments[5].isString()) {
      static std::atomic<unsigned> sequence{0};
      QaDraw ctx{_canvas,image.get(),*src,*dest,paint.get(), fastSample ? SkCanvas::kFast_SrcRectConstraint : SkCanvas::kStrict_SrcRectConstraint,arguments[5].asString(runtime).utf8(runtime),sequence++};
      qaDispatch(ctx,std::make_index_sequence<512>{});
      return jsi::Value::undefined();
    }
"""+anchor)
p.write_text(s)

