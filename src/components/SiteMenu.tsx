"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SITE_SECTIONS } from "@/data/sections";

function focusable(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter(
    (node) => !node.hasAttribute("disabled") && node.tabIndex !== -1,
  );
}

function setHeaderBlur(disabled: boolean) {
  document.querySelectorAll("header").forEach((header) => {
    header.style.backdropFilter = disabled ? "none" : "";
    header.style.setProperty("-webkit-backdrop-filter", disabled ? "none" : "");
  });
}

function lockBodyScroll() {
  const body = document.body;
  const root = document.documentElement;
  const scrollbar = window.innerWidth - root.clientWidth;
  const previous = {
    htmlOverflow: root.style.overflow,
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
    overscroll: body.style.overscrollBehavior,
  };
  root.style.overflow = "hidden";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
  if (scrollbar > 0) {
    const current = Number.parseFloat(body.style.paddingRight) || 0;
    body.style.paddingRight = `${current + scrollbar}px`;
  }
  return () => {
    root.style.overflow = previous.htmlOverflow;
    body.style.overflow = previous.overflow;
    body.style.paddingRight = previous.paddingRight;
    body.style.overscrollBehavior = previous.overscroll;
  };
}

export const SiteMenu = memo(function SiteMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const blurTimer = useRef<number>(0);
  const unlockTimer = useRef<number>(0);
  const unlockScroll = useRef<(() => void) | null>(null);
  const openRef = useRef(false);
  openRef.current = open;

  function setMenuFlag(next: boolean) {
    window.clearTimeout(blurTimer.current);
    if (next) {
      document.documentElement.dataset.menuOpen = "true";
      setHeaderBlur(true);
      return;
    }
    blurTimer.current = window.setTimeout(() => {
      delete document.documentElement.dataset.menuOpen;
      setHeaderBlur(false);
    }, 240);
  }

  function paintOpen(next: boolean) {
    const root = rootRef.current;
    if (!root) return;
    root.dataset.open = String(next);
    root.inert = !next;
    if (next) root.removeAttribute("aria-hidden");
    else root.setAttribute("aria-hidden", "true");
  }

  useEffect(() => {
    setMounted(true);
    return () => {
      window.clearTimeout(blurTimer.current);
      window.clearTimeout(unlockTimer.current);
      unlockScroll.current?.();
      unlockScroll.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const root = rootRef.current;
    if (!root) return;
    root.dataset.warming = "true";
    root.dataset.open = "true";
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => {
        if (!openRef.current) root.dataset.open = "false";
        delete root.dataset.warming;
      });
    });
    return () => {
      window.cancelAnimationFrame(outer);
      window.cancelAnimationFrame(inner);
    };
  }, [mounted]);

  useEffect(() => {
    setOpen(false);
    setMenuFlag(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    window.clearTimeout(unlockTimer.current);
    const menuButton = buttonRef.current;
    const drawer = drawerRef.current;
    const frame = window.requestAnimationFrame(() => {
      if (!unlockScroll.current) unlockScroll.current = lockBodyScroll();
      drawer?.querySelector<HTMLElement>("[data-menu-close]")?.focus({ preventScroll: true });
    });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuFlag(false);
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const items = focusable(drawer);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(unlockTimer.current);
      unlockTimer.current = window.setTimeout(() => {
        unlockScroll.current?.();
        unlockScroll.current = null;
        if (!openRef.current) menuButton?.focus({ preventScroll: true });
      }, 240);
    };
  }, [open]);

  const drawer = (
    <div
      ref={rootRef}
      className="site-menu-root"
      data-open={open}
      inert={!open}
      aria-hidden={!open}
    >
      <button
        type="button"
        className="site-menu-backdrop"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={() => {
          setMenuFlag(false);
          setOpen(false);
        }}
      />
      <div
        ref={drawerRef}
        id="site-menu"
        className="site-menu-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-[family-name:var(--font-syne)] text-lg">
            Sections
          </h2>
          <button
            type="button"
            data-menu-close
            className="rounded-full border border-[#243038] px-3 py-1.5 text-sm text-[#e8eef2] hover:border-[#10E86B]/60"
            onClick={() => {
              setMenuFlag(false);
              setOpen(false);
            }}
          >
            Close
          </button>
        </div>
        <nav className="mt-5 space-y-2" aria-label="Site sections">
          {SITE_SECTIONS.map((section) => {
            const current = pathname === section.href;
            return (
              <Link
                key={section.href}
                href={section.href}
                aria-current={current ? "page" : undefined}
                className="site-menu-link"
                data-active={current}
                onClick={() => {
                  setMenuFlag(false);
                  setOpen(false);
                }}
              >
                <span className="block text-sm font-medium">{section.label}</span>
                <span className="mt-1 block text-xs leading-5 text-[#8b98a5]">{section.description}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="menu-button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="site-menu"
        onPointerDown={() => {
          if (!open) setMenuFlag(true);
        }}
        onPointerCancel={() => {
          if (!openRef.current) setMenuFlag(false);
        }}
        onClick={() => {
          setOpen((value) => {
            const next = !value;
            paintOpen(next);
            setMenuFlag(next);
            return next;
          });
        }}
      >
        <span />
        <span />
        <span />
      </button>
      {mounted ? createPortal(drawer, document.body) : null}
    </>
  );
});
