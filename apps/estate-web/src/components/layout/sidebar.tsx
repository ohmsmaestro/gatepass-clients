import SidebarContent from "./sidebar-content";

/**
 * Desktop sidebar: sidebar paper, right border. 240 px from 1280 px; a
 * 56 px icon rail with tooltips between 1024 and 1279 px (EST-014).
 */
const Sidebar = () => (
  <aside className="sticky top-0 hidden h-screen w-14 shrink-0 border-r border-line bg-paper-side lg:block xl:w-sidebar">
    <SidebarContent collapsesToRail />
  </aside>
);

export default Sidebar;
