import { afterEach, expect, test } from "vitest"
import { cleanup, render } from "./helpers/react"
import AddNewQuoteModal from "../../src/components/AddNewQuoteModal"
import AllQuotesModal from "../../src/components/AllQuotesModal"
import PlatformCard from "../../src/components/PlatformCard"
import { useQuotesStore } from "../../src/zustand/quotes.store"

afterEach(async () => {
   await cleanup()
   useQuotesStore.setState(useQuotesStore.getInitialState())
})

function expectButton(container, name) {
   const button = container.querySelector(`button[aria-label="${name}"]`)
   expect(button).not.toBeNull()
   expect(button.title).toBe(name)
}

test("the add quote modal labels its close button", async () => {
   useQuotesStore.setState({ showAddNewQuoteModal: true })
   expectButton(await render(<AddNewQuoteModal />), "Close")
})

test("the custom quote list labels its close and delete buttons", async () => {
   useQuotesStore.setState({
      showAllQuotesModal: true,
      showCustomQuotesInModal: true,
      customQuotes: [{ text: "Example", author: "Test" }],
   })
   const modal = await render(<AllQuotesModal />)
   expectButton(modal, "Close")
   expectButton(modal, "Delete quote")
})

test("the snooze button names its platform", async () => {
   const platform = { id: "example", name: "Example", domain: "example.org", icon: () => null }
   expectButton(await render(<PlatformCard platform={platform} />), "Snooze Example")
})
