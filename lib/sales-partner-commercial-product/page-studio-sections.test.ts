import assert from "node:assert/strict";
import {
  defaultPageStudioSections,
  isRequiredPageStudioSection,
  movePageStudioSection,
  sanitizePageStudioSections,
  setPageStudioSectionVisible,
} from "./page-studio-sections";
import { embedPageStudioDesignInLocaleVersions, extractPageStudioSectionsFromLocaleVersions } from "./page-studio-design";
import { applyPageStudioTemplate } from "./page-studio-design";

const layout = defaultPageStudioSections();
assert.equal(layout[0]?.id, "hero");
assert.equal(layout.find((section) => section.id === "hero")?.visible, true);
assert.equal(layout.find((section) => section.id === "faq")?.visible, false);
assert.equal(isRequiredPageStudioSection("registration"), true);

const hidden = setPageStudioSectionVisible(layout, "hero", false);
assert.equal(hidden.find((section) => section.id === "hero")?.visible, true);
const aboutHidden = setPageStudioSectionVisible(layout, "about", false);
assert.equal(aboutHidden.find((section) => section.id === "about")?.visible, false);

const moved = movePageStudioSection(layout, "about", -1);
assert.equal(moved[0]?.id, "about");
assert.equal(moved[1]?.id, "hero");

const sanitized = sanitizePageStudioSections([
  { id: "footer", visible: false },
  { id: "footer", visible: true },
  { id: "not-a-section", visible: true },
]);
assert.equal(sanitized[0]?.id, "footer");
assert.equal(sanitized[0]?.visible, true);
assert.equal(sanitized.length, layout.length);

const embedded = embedPageStudioDesignInLocaleVersions(
  { en: { headline: "Hello" } },
  applyPageStudioTemplate("commerce"),
  moved,
);
assert.equal(extractPageStudioSectionsFromLocaleVersions(embedded)[0]?.id, "about");

console.log("page-studio-sections.test.ts: ok");
