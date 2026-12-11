// RENDER REACT COMPONENTS INTO happy-dom AND WAIT FOR THEM THE WAY REACT'S TEST UTILITIES EXPECT
import { act } from "react"
import { createRoot } from "react-dom/client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots = new Set()

export async function render(element, container = document.body.appendChild(document.createElement("div"))) {
   const root = createRoot(container)
   roots.add(root)
   await act(async () => root.render(element))
   return container
}

// LET PROMISES, TIMERS AND STATE UPDATES SETTLE INSIDE act()
export const flush = (ms = 0) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))

export async function cleanup() {
   for (const root of roots) await act(async () => root.unmount())
   roots.clear()
   document.body.innerHTML = ""
}

export async function click(element) {
   await act(async () => element.click())
}

// SET AN <input>/<textarea> VALUE SO REACT'S onChange FIRES
export async function type(element, value) {
   const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
   await act(async () => {
      Object.getOwnPropertyDescriptor(proto, "value").set.call(element, value)
      element.dispatchEvent(new Event("input", { bubbles: true }))
   })
}

export const byText = (text, root = document.body, selector = "*") =>
   [...root.querySelectorAll(selector)].find((el) => el.textContent.trim() === text && [...el.children].every((c) => c.textContent.trim() !== text))

// A BUTTON BY ITS VISIBLE TEXT (IGNORING ICONS AND WRAPPING SPANS)
export const button = (text, root = document.body) =>
   [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === text)
