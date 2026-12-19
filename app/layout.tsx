import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "需求匹配与派单",
  description:
    "武汉市青年卡 · 豚豚校园互助 A2A 联动平台（沙盒虚拟积分，不接真实支付，默认单笔上限 50 元）",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:"(function(){var d=document.documentElement,m=\"system\";try{m=localStorage.getItem(\"saig-15-appearance\")||m}catch(e){}d.dataset.mode=m;d.dataset.theme=m===\"dark\"||m===\"system\"&&matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\"})()"}}/></head>
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
