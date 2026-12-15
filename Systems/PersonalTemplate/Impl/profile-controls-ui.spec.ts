import { expect, test } from "./file-application.test-support.ts";
import { writeFile } from "node:fs/promises";

test("personal list panels use compact accessible icons and the Broccoli icon is centered", async ({ page }, info) => {
  await page.setViewportSize({ width: 865, height: 639 });
  await page.goto("/?page=user");
  const form = page.getByRole("form", { name: "Personal information", exact: true });
  await expect(form).toBeVisible();
  await form.getByRole("button", { name: "Add Experience", exact: true }).click();
  const readFocusedTooltip = async (label: string): Promise<string | null> => {
    const control = form.getByRole("button", { name: label, exact: true });
    await control.focus();
    const readDescriptionId = async (): Promise<string | null> => {
      const attr = await control.getAttribute("aria-describedby");
      return attr?.split(/\s+/u).find((token) => token.endsWith("--description")) ?? null;
    };
    await expect.poll(readDescriptionId).not.toBeNull();
    const descriptionId = await readDescriptionId();
    if (!descriptionId) return null;
    const tooltipHostId = descriptionId.slice(0, -"--description".length);
    const tooltip = page.locator(`[id="${tooltipHostId}"] .tooltip`);
    await expect(tooltip).toBeVisible();
    return (await tooltip.textContent())?.trim() ?? null;
  };
  const addTooltip = await readFocusedTooltip("Add Experience");
  const removeTooltip = await readFocusedTooltip("Remove Experience 1");
  const record = await page.evaluate(() => {
    function fixtureStyle(value: unknown): CSSStyleDeclaration {
      if (!(value instanceof Element)) throw Error("Fixture expected a styled element");
      return getComputedStyle(value);
    }

    function fixtureInstance<T>(value: unknown, constructor: abstract new (...arguments_: never[]) => T): T {
      if (!(value instanceof constructor)) throw new Error(`Fixture expected ${constructor.name}.`);
      return value;
    }

    function requiredFixture<T>(value: T | null | undefined): T {
      if (value === null || value === undefined) throw new Error("Fixture expected a browser value.");
      return value;
    }

    const formEl = document.querySelector('form[aria-label="Personal information"]');
    const add = requiredFixture(formEl).querySelector('[aria-label="Add Experience"]');
    const remove = requiredFixture(formEl).querySelector('[aria-label="Remove Experience 1"]');
    const group = requiredFixture(add).closest("fieldset");
    const pin = document.querySelector(".navigation-bush-trigger");
    const svg = requiredFixture(pin).querySelector("svg");
    const a = requiredFixture(pin).getBoundingClientRect();
    const b = requiredFixture(svg).getBoundingClientRect();
    return {
      add: requiredFixture(add).textContent,
      remove: requiredFixture(remove).textContent,
      addNativeTitle: fixtureInstance(requiredFixture(add), HTMLElement).getAttribute("title"),
      removeNativeTitle: fixtureInstance(requiredFixture(remove), HTMLElement).getAttribute("title"),
      listPanel: parseFloat(fixtureStyle(requiredFixture(group)).borderTopWidth) > 0,
      broccoliCentered: Math.abs(a.x + a.width / 2 - b.x - b.width / 2) <= 1 && Math.abs(a.y + a.height / 2 - b.y - b.height / 2) <= 1,
    };
  });
  const recorded = { ...record, addTooltip, removeTooltip };
  await writeFile(info.outputPath("profile-controls-record.json"), JSON.stringify(recorded, null, 2));
  await page.screenshot({ path: info.outputPath("profile-controls.png") });
  expect(recorded).toEqual({
    add: "+",
    remove: "×",
    addNativeTitle: null,
    removeNativeTitle: null,
    addTooltip: "Edit draft field\nUpdate an optional, nullable, list, reference, or collection field in the draft.\nAdd Experience",
    removeTooltip: "Edit draft field\nUpdate an optional, nullable, list, reference, or collection field in the draft.\nRemove Experience 1",
    listPanel: true,
    broccoliCentered: true,
  });
  await form.getByRole("button", { name: "Add Experience", exact: true }).click();
  await form.getByRole("textbox", { name: "Experience 2", exact: true }).fill("Retain this value");
  await form.getByRole("button", { name: "Remove Experience 1", exact: true }).click();
  await expect(form.getByRole("textbox", { name: "Experience 1", exact: true })).toHaveValue("Retain this value");
  await expect(form.getByRole("button", { name: "Remove Experience 1", exact: true })).not.toHaveAttribute("title");
  expect(await readFocusedTooltip("Remove Experience 1")).toBe("Edit draft field\nUpdate an optional, nullable, list, reference, or collection field in the draft.\nRemove Experience 1");
  await page.setViewportSize({ width: 554, height: 582 });
  await page.screenshot({ path: info.outputPath("profile-controls-narrow.png") });
});
