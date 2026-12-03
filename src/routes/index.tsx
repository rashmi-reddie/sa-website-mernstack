import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { siteHTML, siteScript } from "../site-content";
import "../site.css?raw";

// Import as raw URL so we can inject the original CSS without Tailwind processing
import siteCssUrl from "../site.css?url";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spatial Alphabet | AI-Enabled Geospatial & Engineering Solutions" },
      { name: "description", content: "Spatial Alphabet — AI-Enabled Geospatial & Engineering Solutions" },
    ],
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&family=Raleway:wght@400;600;700;800;900&display=swap" },
      { rel: "stylesheet", href: siteCssUrl },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    const s = document.createElement("script");
    // Wrap in IIFE so re-mounting (React StrictMode) doesn't re-declare globals,
    // but expose inline-handler functions on window so onclick="..." attributes work.
    const exposed = [
      "closeBlogModal","closeDlModal","closeSB","cycleLogoAnim","hGoto",
      "hSlide","openDlModal","processDl","scrollToApply","sendContact",
      "submitCareers","toggleMob",
    ];
    const expose = exposed
      .map((n) => `try{window.${n}=${n};}catch(e){}`)
      .join("");
    s.text = "(function(){\n" + siteScript + "\n" + expose + "\n})();";
    document.body.appendChild(s);

    // --- Smooth scroll + scrollspy for in-page nav links ---
    const NAV_OFFSET = 80; // height of fixed top nav
    const navAnchors = Array.from(
      document.querySelectorAll<HTMLAnchorElement>(
        'a[href^="#"]:not([href="#"])',
      ),
    );

    const onClick = (e: MouseEvent) => {
      const a = e.currentTarget as HTMLAnchorElement;
      const id = a.getAttribute("href")?.slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const top =
        target.getBoundingClientRect().top + window.scrollY - NAV_OFFSET;
      window.scrollTo({ top, behavior: "smooth" });
      history.replaceState(null, "", "#" + id);
    };
    navAnchors.forEach((a) => a.addEventListener("click", onClick));

    // Scrollspy: mark links whose section is currently in view
    const sectionIds = Array.from(
      new Set(
        navAnchors
          .map((a) => a.getAttribute("href")?.slice(1))
          .filter((v): v is string => !!v && !!document.getElementById(v)),
      ),
    );

    const setActive = (id: string | null) => {
      navAnchors.forEach((a) => {
        const isMatch = a.getAttribute("href") === "#" + id;
        a.classList.toggle("is-active", isMatch);
        if (isMatch) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    };

    const computeActive = () => {
      const probe = window.scrollY + NAV_OFFSET + 8;
      let current: string | null = null;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) current = id;
      }
      // Bottom of page → highlight the last section
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4
      ) {
        current = sectionIds[sectionIds.length - 1] ?? current;
      }
      setActive(current);
    };

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        computeActive();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    computeActive();

    return () => {
      navAnchors.forEach((a) => a.removeEventListener("click", onClick));
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
      document.body.removeChild(s);
    };
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: siteHTML }} />;
}
