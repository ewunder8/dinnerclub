/** The navy bar with the logo, for pages people open before they've signed in. */
export default function LogoBar() {
  return (
    <header className="bg-slate min-h-[64px] flex items-center justify-center">
      <p className="font-sans text-xl font-extrabold text-white">dinner<span className="text-citrus">club</span></p>
    </header>
  );
}
