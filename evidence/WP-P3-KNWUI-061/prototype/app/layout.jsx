import './style.css';
export const metadata = { title: '記事の下書き | SOLVI' };
export default function Layout({ children }) {
  return (
    <html lang="ja">
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
