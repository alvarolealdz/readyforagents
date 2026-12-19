"use client";

import { useRef, useState } from "react";
import { type GeneratedFile, generateFiles } from "@/lib/generators";
import type { Report } from "@/lib/types";
import { CopyButton } from "./copy-button";

export function Generator({ report }: { report: Report }) {
  const allFiles = generateFiles(report);
  const checks = report.blocks.flatMap((b) => b.checks);
  const ids = ["llms", "pricing", "a2a"];
  const missing = allFiles.filter(
    (_file, i) => (checks.find((c) => c.id === ids[i])?.points ?? 0) === 0,
  );
  const [files, setFiles] = useState<GeneratedFile[]>([]);
  const [active, setActive] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const file = files[active];
  function generate(useAll = false) {
    const templates = useAll || !missing.length ? allFiles : missing;
    // Adding templates or repeating Generate must never discard an edited draft.
    setFiles((current) => [
      ...current,
      ...templates.filter((template) => !current.some((file) => file.name === template.name)),
    ]);
    setActive(0);
    setTimeout(() => heading.current?.focus(), 0);
  }
  function download() {
    const blob = new Blob([file.content], {
      type: file.name.endsWith("json") ? "application/json" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="generator section-anchor" id="files" aria-labelledby="files-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">FROM CHECK TO CHANGE</span>
          <h2 id="files-title">Fill the gaps. Keep control.</h2>
          <p>Editable drafts from the metadata we found. No AI calls, no invented prices.</p>
        </div>
        <button type="button" className="button button-primary" onClick={() => generate()}>
          {missing.length
            ? `Generate ${missing.length} missing ${missing.length === 1 ? "file" : "files"}`
            : "Generate file templates"}{" "}
          <span aria-hidden="true">↓</span>
        </button>
      </div>
      {!files.length && (
        <div className="file-list">
          {allFiles.map((file) => (
            <span key={file.name}>
              <span className="file-symbol" aria-hidden="true">
                ↳
              </span>
              <code>{file.name}</code>
            </span>
          ))}
        </div>
      )}
      {file && (
        <div className="editor">
          <h3 ref={heading} tabIndex={-1} className="sr-only">
            Generated file editor
          </h3>
          <fieldset className="editor-tabs">
            <legend className="sr-only">Choose a generated file</legend>
            {files.map((item, i) => (
              <button
                key={item.name}
                type="button"
                aria-pressed={active === i}
                onClick={() => setActive(i)}
              >
                {item.name}
              </button>
            ))}
            {files.length < 3 && (
              <button type="button" onClick={() => generate(true)}>
                All templates
              </button>
            )}
          </fieldset>
          <div className="editor-warning">
            <strong>Review before publishing.</strong> {file.warning}
          </div>
          <label htmlFor="file-content" className="editor-label">
            Edit <code>{file.path}</code>
          </label>
          <textarea
            id="file-content"
            spellCheck={false}
            value={file.content}
            onChange={(e) =>
              setFiles(
                files.map((item, i) =>
                  i === active ? { ...item, content: e.target.value } : item,
                ),
              )
            }
            rows={15}
          />
          <div className="editor-footer">
            <span>
              Publish at <code>{file.path}</code>
            </span>
            <div className="button-row">
              <CopyButton text={file.content}>Copy file</CopyButton>
              <button type="button" className="button button-primary" onClick={download}>
                Download
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
