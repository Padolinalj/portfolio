/** Re-mounts on every navigation, giving each route a smooth enter transition (CSS, so it works without JS). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
