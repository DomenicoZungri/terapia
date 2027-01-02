export const viewport = { themeColor: "#f2f2f7" };
import "./style.css";
export const metadata = {
  title: "Terapia",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/capsula-180.png" },
  robots: { index: false },
};
export default function Layout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
