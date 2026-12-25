import SidebarContent from "./sidebar-content";

/** Desktop sidebar: 240 px, sidebar paper, right border. */
const Sidebar = () => (
  <aside className="sticky top-0 hidden h-screen w-sidebar shrink-0 border-r border-line bg-paper-side lg:block">
    <SidebarContent />
  </aside>
);

export default Sidebar;
