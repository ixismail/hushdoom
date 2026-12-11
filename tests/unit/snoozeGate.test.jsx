// "WHY ARE YOU HERE?" PROMPT BEFORE A SNOOZE: A 10-SECOND WAIT AND A REASON ARE BOTH REQUIRED
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { act } from "react"
import { installFakeChrome } from "./helpers/fakeChrome"
import { byText, cleanup, click, render } from "./helpers/react"
import SnoozeGate, { SNOOZE_WAIT_SECONDS } from "../../src/components/SnoozeGate"
import { useSnoozeGateStore } from "../../src/zustand/snoozeGate.store"

const text = () => document.body.textContent
const confirmButton = () => document.querySelector("[role=dialog] .bg-orange-500")
const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
const request = (label, onConfirm) => act(() => useSnoozeGateStore.getState().requestSnooze({ label, onConfirm }))

let chrome
beforeEach(() => {
   chrome = installFakeChrome()
   useSnoozeGateStore.setState({ pauseBeforeSnooze: true, pending: null })
   vi.useFakeTimers()
})
afterEach(async () => {
   await cleanup()
   vi.useRealTimers()
})

describe("the prompt", () => {
   test("the snooze starts only after the wait and a chosen reason", async () => {
      expect(SNOOZE_WAIT_SECONDS).toBe(10)
      const onConfirm = vi.fn()
      await render(<SnoozeGate />)
      await request("YouTube, 15 min", onConfirm)

      expect(text()).toContain("Why are you here?")
      expect(text()).toContain("You're about to show the feed for YouTube, 15 min.")
      expect(confirmButton().textContent).toBe("Wait 10s")
      expect(confirmButton().disabled).toBe(true)

      await advance(4000)
      expect(confirmButton().textContent).toBe("Wait 6s")

      await click(byText("Taking a planned break", document.body, "button"))
      expect(confirmButton().disabled).toBe(true) // A REASON ISN'T ENOUGH ON ITS OWN

      await advance(6000)
      expect(confirmButton().textContent).toBe("Show the feed")
      expect(confirmButton().disabled).toBe(false)

      await click(confirmButton())
      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(document.querySelector("[role=dialog]")).toBeNull()
   })

   test("after the wait, it still needs a reason", async () => {
      await render(<SnoozeGate />)
      await request("X, 5 min", vi.fn())
      await advance(10_000)
      expect(confirmButton().textContent).toBe("Pick a reason")
      expect(confirmButton().disabled).toBe(true)
   })

   test("'Just bored' gets a gentle nudge, but is still allowed", async () => {
      await render(<SnoozeGate />)
      await request("X, 5 min", vi.fn())
      await click(byText("Just bored, honestly", document.body, "button"))
      expect(text()).toContain("That's what the feed is counting on.")
      await advance(10_000)
      expect(confirmButton().disabled).toBe(false)
   })

   test("'Never mind' and clicking outside cancel without snoozing", async () => {
      const onConfirm = vi.fn()
      await render(<SnoozeGate />)
      await request("X, 5 min", onConfirm)
      await click(byText("Never mind", document.body, "button"))
      expect(document.querySelector("[role=dialog]")).toBeNull()

      await request("X, 5 min", onConfirm)
      await click(document.querySelector("[role=dialog]").parentElement) // THE BACKDROP
      expect(document.querySelector("[role=dialog]")).toBeNull()

      await request("X, 5 min", onConfirm)
      await click(document.querySelector("[role=dialog]")) // INSIDE THE DIALOG: STAYS OPEN
      expect(document.querySelector("[role=dialog]")).toBeTruthy()
      expect(onConfirm).not.toHaveBeenCalled()
   })

   test("a new request starts the wait and the choice over", async () => {
      await render(<SnoozeGate />)
      await request("X, 5 min", vi.fn())
      await click(byText("Replying to someone", document.body, "button"))
      await advance(10_000)
      await click(byText("Never mind", document.body, "button"))

      await request("X, 1 hour", vi.fn())
      expect(confirmButton().textContent).toBe("Wait 10s")
      expect(document.querySelector("[aria-pressed=true]")).toBeNull()
   })

   test("the reason isn't saved anywhere", async () => {
      await render(<SnoozeGate />)
      await request("X, 5 min", vi.fn())
      await click(byText("Looking for something specific", document.body, "button"))
      await advance(10_000)
      await click(confirmButton())
      expect(chrome.storage.local.set).not.toHaveBeenCalled()
      expect(chrome.storage.sync.set).not.toHaveBeenCalled()
   })
})

describe("the setting", () => {
   test("with 'pause before snoozing' off, the snooze starts straight away", async () => {
      const onConfirm = vi.fn()
      useSnoozeGateStore.setState({ pauseBeforeSnooze: false })
      await render(<SnoozeGate />)
      await request("X, 5 min", onConfirm)
      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(document.querySelector("[role=dialog]")).toBeNull()
   })

   test("is on by default, loads from storage and is saved when changed", async () => {
      const { loadPauseBeforeSnooze, setPauseBeforeSnooze } = useSnoozeGateStore.getState()
      await loadPauseBeforeSnooze()
      expect(useSnoozeGateStore.getState().pauseBeforeSnooze).toBe(true)

      chrome.storage.local._seed({ hushdoom_pause_before_snooze: false })
      await loadPauseBeforeSnooze()
      expect(useSnoozeGateStore.getState().pauseBeforeSnooze).toBe(false)

      setPauseBeforeSnooze(true)
      expect(chrome.storage.local._dump().hushdoom_pause_before_snooze).toBe(true)
   })
})
