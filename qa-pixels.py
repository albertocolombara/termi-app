from pathlib import Path
root=Path("node_modules/@shopify/react-native-skia/cpp/api")
def edit(name,old,new,start=""):
 p=root/name
 s=p.read_text(); i=s.index(old,s.index(start));p.write_text(s[:i]+new+s[i+len(old):])
anchor="    if (count > 1 && arguments[1].isObject())"
edit("JsiSkSurface.h",anchor,"""
    SkPixmap pm,b;
    if(image && image->width()==image->height() && (image->width()==768 || image->width()==1536 || image->width()==1024) && image->peekPixels(&pm) && surface->peekPixels(&b)){
      auto owner=new sk_sp<SkImage>(image);
      auto tagged=SkImages::RasterFromPixmap(pm,[](const void* ptr,void* ctx){
        auto ref=static_cast<sk_sp<SkImage>*>(ctx);
        __android_log_print(4,"M35Pixel","drop pixels=%p originalLast=%d",ptr,(*ref)->unique());
        delete ref;
      },owner);
      if(tagged){
        __android_log_print(4,"M35Pixel","snapshot pixels=%p backing=%p width=%d image=%u",pm.addr(),b.addr(),image->width(),tagged->uniqueID());
        image=std::move(tagged);
      }
    }
"""+anchor,"JSI_HOST_FUNCTION(makeImageSnapshot)")
edit("JsiSkShader.h","#include <memory>","#include <memory>\n#include <android/log.h>")
edit("JsiSkShader.h","  // A shader node","""
  const void* qaPixels=nullptr;
  void releaseResources() override {
    auto* current=getObjectUnchecked().get(); if(qaPixels && current) __android_log_print(4,"M35Pixel","shader-release pixels=%p wrapper=%p last=%d",qaPixels,this,current->unique());
    setObject(nullptr);
  }
  ~JsiSkShader() override { if(qaPixels) releaseResources(); }
  // A shader node""")
edit("JsiSkImage.h","return std::make_shared<JsiSkShader>(getContext(), std::move(shader));","""
    auto wrapper=std::make_shared<JsiSkShader>(getContext(),std::move(shader));
    SkPixmap pm;
    if(getObject()->width()==getObject()->height() && getObject()->peekPixels(&pm)){
      wrapper->qaPixels=pm.addr();
      __android_log_print(4,"M35Pixel","shader pixels=%p image=%u wrapper=%p",pm.addr(),getObject()->uniqueID(),wrapper.get());
    }
    return wrapper;""","makeShaderOptions(double")

