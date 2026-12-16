import "./style.css";
export const metadata = {
  title: "EvalForge · LLM evaluation",
  description: "Run and compare reproducible language model benchmarks",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
