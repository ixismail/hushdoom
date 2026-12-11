// LOADS AN UNPACKED ADD-ON INTO A RUNNING FIREFOX, AND RUNS CODE IN ITS BACKGROUND PAGE, THROUGH
// FIREFOX'S REMOTE DEBUGGING PROTOCOL: THE SAME THING about:debugging DOES FOR "Load Temporary
// Add-on" AND ITS CONSOLE. PLAYWRIGHT CAN'T LOAD FIREFOX EXTENSIONS OR OPEN moz-extension://
// PAGES, SO THE FIREFOX TESTS START FIREFOX'S DEBUGGER SERVER AND TALK TO IT WITH THIS.
//
// THE PROTOCOL: EACH MESSAGE IS "<byte length>:<JSON>". REQUESTS GO "to" AN ACTOR; REPLIES COME
// BACK "from" IT. THE ROOT ACTOR GREETS FIRST.
import net from "node:net"

export class FirefoxDebugger {
   static async connect(port, timeout = 15_000) {
      const client = new FirefoxDebugger(await connectWithRetry(port, timeout))
      await client.#next((m) => m.from === "root") // GREETING
      return client
   }

   #socket
   #buffer = Buffer.alloc(0)
   #inbox = []
   #waiting = []
   #watched = new Map() // ADD-ON ID -> WATCHER ACTOR
   #targets = new Map() // TARGET ACTOR -> { watcher, url, consoleActor }

   constructor(socket) {
      this.#socket = socket
      socket.on("data", (chunk) => this.#receive(chunk))
   }

   // INSTALLS THE FOLDER AS A TEMPORARY ADD-ON (REMOVED WHEN FIREFOX CLOSES); RETURNS ITS ID
   async installTemporaryAddon(addonPath) {
      const { addonsActor } = await this.#request({ to: "root", type: "getRoot" })
      const reply = await this.#request({ to: addonsActor, type: "installTemporaryAddon", addonPath })
      if (reply.error) throw new Error(`Firefox refused the add-on: ${reply.error} ${reply.message ?? ""}`)
      return reply.addon.id
   }

   // RUNS `expression` IN THE ADD-ON'S BACKGROUND PAGE. IF IT RETURNS A PROMISE, WAITS FOR IT; THE
   // RESULT MUST BE JSON. e.g. evaluate(id, "chrome.storage.local.get('key')")
   async evaluate(addonId, expression) {
      const consoleActor = await this.#consoleActorFor(addonId)
      const slot = `__hushdoomTest${Math.random().toString(36).slice(2)}`
      // THE CONSOLE CAN'T AWAIT, SO PARK THE OUTCOME IN A GLOBAL AND POLL FOR IT
      await this.#evaluate(consoleActor, `globalThis.${slot} = undefined;
         Promise.resolve().then(() => (${expression}))
            .then((value) => { globalThis.${slot} = JSON.stringify({ value: value ?? null }) },
                  (error) => { globalThis.${slot} = JSON.stringify({ error: String(error) }) })`)
      for (const deadline = Date.now() + 10_000; Date.now() < deadline;) {
         const outcome = await this.#evaluate(consoleActor, `globalThis.${slot}`)
         if (typeof outcome === "string") {
            await this.#evaluate(consoleActor, `delete globalThis.${slot}`)
            const { value, error } = JSON.parse(outcome)
            if (error) throw new Error(`In the add-on's background page: ${error}`)
            return value
         }
         await new Promise((r) => setTimeout(r, 50))
      }
      throw new Error(`Timed out evaluating in the add-on: ${expression}`)
   }

   close() {
      this.#socket.destroy()
   }

   // THE BACKGROUND PAGE'S CONSOLE. CURRENT FIREFOX REPORTS AN ADD-ON'S PAGES THROUGH A "WATCHER"
   // THAT KEEPS SENDING target-available / target-destroyed EVENTS (SEE #receive), SO A RESTARTED
   // EVENT PAGE IS PICKED UP TOO.
   async #consoleActorFor(addonId) {
      if (!this.#watched.has(addonId)) {
         const { addons } = await this.#request({ to: "root", type: "listAddons" })
         const addon = addons.find((a) => a.id === addonId)
         if (!addon) throw new Error(`Add-on ${addonId} is not installed`)
         const watcher = await this.#request({ to: addon.actor, type: "getWatcher" })
         this.#watched.set(addonId, watcher.actor)
         await this.#request({ to: watcher.actor, type: "watchTargets", targetType: "frame" })
      }
      const watcher = this.#watched.get(addonId)
      for (const deadline = Date.now() + 10_000; Date.now() < deadline;) {
         const background = [...this.#targets.values()]
            .find((t) => t.watcher === watcher && t.url?.endsWith("/_generated_background_page.html"))
         if (background) return background.consoleActor
         await new Promise((r) => setTimeout(r, 50))
      }
      throw new Error(`No background page found for ${addonId}`)
   }

   async #evaluate(consoleActor, text) {
      const { resultID } = await this.#request({ to: consoleActor, type: "evaluateJSAsync", text })
      const result = await this.#next((m) => m.type === "evaluationResult" && m.resultID === resultID)
      if (result.hasException) throw new Error(`Evaluation failed: ${result.exceptionMessage}`)
      // PRIMITIVES COME BACK AS THEMSELVES; undefined AS { type: "undefined" }
      return typeof result.result === "object" && result.result !== null ? undefined : result.result
   }

   #request(packet) {
      this.#send(packet)
      return this.#next((m) => m.from === packet.to && !m.type)
   }

   #send(packet) {
      const json = JSON.stringify(packet)
      this.#socket.write(`${Buffer.byteLength(json)}:${json}`)
   }

   #next(matches) {
      const index = this.#inbox.findIndex(matches)
      if (index >= 0) return Promise.resolve(this.#inbox.splice(index, 1)[0])
      return new Promise((resolve) => this.#waiting.push({ matches, resolve }))
   }

   #receive(chunk) {
      this.#buffer = Buffer.concat([this.#buffer, chunk])
      for (;;) {
         const colon = this.#buffer.indexOf(":")
         if (colon < 0) return
         const length = Number(this.#buffer.subarray(0, colon).toString())
         if (this.#buffer.length < colon + 1 + length) return
         const message = JSON.parse(this.#buffer.subarray(colon + 1, colon + 1 + length).toString())
         this.#buffer = this.#buffer.subarray(colon + 1 + length)
         if (message.type === "target-available-form") {
            const { actor, url, consoleActor } = message.target
            this.#targets.set(actor, { watcher: message.from, url, consoleActor })
            continue
         }
         if (message.type === "target-destroyed-form") {
            this.#targets.delete(message.target.actor)
            continue
         }
         const waiter = this.#waiting.findIndex((w) => w.matches(message))
         if (waiter >= 0) this.#waiting.splice(waiter, 1)[0].resolve(message)
         else this.#inbox.push(message)
      }
   }
}

// THE DEBUGGER SERVER STARTS A MOMENT AFTER FIREFOX ITSELF
async function connectWithRetry(port, timeout) {
   const deadline = Date.now() + timeout
   for (;;) {
      try {
         return await new Promise((resolve, reject) => {
            const socket = net.connect(port, "127.0.0.1", () => resolve(socket))
            socket.once("error", reject)
         })
      } catch (error) {
         if (Date.now() > deadline) throw new Error(`Couldn't reach Firefox's debugger on port ${port}: ${error.message}`)
         await new Promise((r) => setTimeout(r, 200))
      }
   }
}
