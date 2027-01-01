import { useRef, useState } from 'react'

// Shown and copied as they are. No comments: an interactive zsh doesn't read them as such.
const CLONE = 'git clone https://github.com/realJohnDoe/structra\n'
const INSTALL_PYTHON = `${CLONE}uv tool install ./structra/parsers/python`
const INSTALL_TYPESCRIPT = `${CLONE}(cd structra && pnpm install --frozen-lockfile && npm install -g ./parsers/typescript)`
const RUN = `cd path/to/your-repo
structra-parse-python -o your-repo.graph.json`

function Commands({ name, text }: { name: string; text: string }) {
  const [status, setStatus] = useState('')
  const timer = useRef<number>(undefined)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Could not copy')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setStatus(''), 2000)
  }

  return (
    <>
      <pre>
        <code>{text}</code>
      </pre>
      <div className="copy">
        <button type="button" className="control" aria-label={`Copy the commands to ${name}`} onClick={copy}>
          Copy
        </button>
        <span role="status">{status}</span>
      </div>
    </>
  )
}

/** The header's button and its dialog: how to make a Graph File of your own repo, and where to choose it. */
export function OwnRepo({ onChoose }: { onChoose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const choose = useRef<HTMLButtonElement>(null)

  const open = () => {
    dialog.current!.showModal()
    // The dialog would focus its first button. preventScroll keeps the start of the text in view.
    choose.current!.focus({ preventScroll: true })
  }

  return (
    <>
      <button type="button" className="control own-button" aria-haspopup="dialog" onClick={open}>
        <span className="wide-only">Open your own repo</span>
        <span className="phone-only">Open yours</span>
      </button>
      {/* A file dropped on the open dialog is loaded like one dropped on the page. */}
      <dialog ref={dialog} className="own-repo" aria-labelledby="own-repo-title" onDrop={() => dialog.current!.close()}>
        <h2 id="own-repo-title">Open your own repo</h2>
        <p>Structra draws a Graph File: the files of your repository and which imports which, but not their contents.</p>
        <p>
          A Parser makes the Graph File. Install only the one for your language. For <strong>Python, Rust or C</strong>, with git and uv:
        </p>
        <Commands name="install the Python, Rust and C Parsers" text={INSTALL_PYTHON} />
        <p>
          For <strong>TypeScript or JavaScript</strong>, with git, Node.js 22.18 or later and pnpm:
        </p>
        <Commands name="install the TypeScript and JavaScript Parser" text={INSTALL_TYPESCRIPT} />
        <p>
          Then run it on your repository. For another language, replace <code>-python</code> with <code>-typescript</code>, <code>-rust</code> or{' '}
          <code>-c</code>.
        </p>
        <Commands name="run a Parser" text={RUN} />
        <p>
          The checkout must be clean and have an <code>origin</code> remote.
        </p>
        <p>Installed a Parser before? Update the clone and install it again: a Graph File only works with the same structra commit as the app.</p>
        <p>Choose the file here or drop it anywhere on the page. It is read in your browser and never uploaded.</p>
        <form method="dialog">
          <button
            ref={choose}
            type="button"
            className="control primary"
            onClick={() => {
              dialog.current!.close()
              onChoose()
            }}
          >
            Choose file
          </button>
          <button className="control">Close</button>
          <a href="https://github.com/realJohnDoe/structra#run-it-on-your-own-repo" target="_blank" rel="noopener">
            README on GitHub
          </a>
        </form>
      </dialog>
    </>
  )
}
