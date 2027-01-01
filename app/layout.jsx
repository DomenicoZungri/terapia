import "./style.css";
export const metadata = {
  title: "Terapia",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/192.png" },
  robots: { index: false },
};
export default function Layout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
