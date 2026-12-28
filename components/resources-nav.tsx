"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const resources = [
  { href: "/#methodology", label: "Methodology" },
  { href: "/rankings", label: "Rankings" },
  { href: "/guides", label: "Guides" },
];

export function ResourcesNav() {
  return <ResourcesDisclosure key={usePathname()} />;
}

function ResourcesDisclosure() {
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      if (disclosure.current?.contains(document.activeElement)) {
        event.preventDefault();
        trigger.current?.focus();
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissWithEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissWithEscape);
    };
  }, [open]);

  return (
    <div className="resources-nav" ref={disclosure}>
      <button
        type="button"
        className="resources-trigger"
        ref={trigger}
        aria-expanded={open}
        aria-controls="resources-links"
        onClick={() => setOpen(!open)}
      >
        Resources
        <span aria-hidden="true" />
      </button>
      <ul id="resources-links" className="resources-links" hidden={!open}>
        {resources.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} prefetch={false} onClick={() => setOpen(false)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
