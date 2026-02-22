import PlatformCard from "./PlatformCard"
import { PLATFORMS } from "../constants/plateforms";
import { useSitesStore } from "../zustand/sites.store";
import { IoInformationCircleOutline } from "react-icons/io5";
import { author, EXTENSION_GITHUB_ISSUES_URL, EXTENSION_GITHUB_URL } from "../constants/constants";

export default function Sites() {

    const { enabledPlatforms, blockAllPlatforms, unblockAllPlatforms } = useSitesStore();

    const allEnabled = PLATFORMS.length > 0 && enabledPlatforms.length === PLATFORMS.length;

    return (
        <section className="theme-animation space-y-3 min-h-[55vh]">

            <div className="flex items-center justify-between mb-4">

                <h2 className="text-sm font-medium text-neutral-400">
                    Platforms
                </h2>

                {/* BLOCK & UNBLOCK ALL BUTTONS */}
                {allEnabled ? (
                    <button onClick={() => unblockAllPlatforms()}
                        className="text-xs text-neutral-400 hover:text-orange-400 transition-colors">
                        Unblock all
                    </button>
                ) : (
                    <button onClick={() => blockAllPlatforms()}
                        className="text-xs text-neutral-400 hover:text-orange-400 transition-colors">
                        Block all
                    </button>
                )}

            </div>

            {/* PLATFORMS CARDS */}
            <div className="grid grid-cols-2 gap-3">
                {PLATFORMS.map((p) =>
                    <PlatformCard key={p.id} platform={p} />
                )}
            </div>

            <div className="px-5 pt-3 pb-4 border-l-2 border-orange-500 rounded-xl mt-10">

                <h5 className="font-bold text-orange-400 mb-2 flex items-center gap-1 uppercase">
                    <IoInformationCircleOutline size={22} />
                    Note:
                </h5>

                <p className="text-sm text-neutral-400">
                    Inorder to add any new platform, its just a 5 minute process.

                    <ul className="list-disc list-inside pl-1 pt-1">
                        <li>
                            If you are a developer, please feel free to contribute to the project on {" "}
                            <a href={EXTENSION_GITHUB_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-orange-400 hover:underline transition-colors"
                            >
                                GitHub.
                            </a>
                        </li>
                        <li>

                            If you are not a technical person, please open a

                            {" "} on {" "}

                            <a href={EXTENSION_GITHUB_ISSUES_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-orange-400 hover:underline transition-colors"
                            >
                                GitHub Issue.
                            </a>

                            {" "} or email me at {" "}

                            <a href={`mailto:${author.email}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-orange-400 hover:underline transition-colors"
                            >
                                {author.email}.
                            </a>

                            {" "} I will entertain you query as soon as possible.

                        </li>
                    </ul>
                </p>

            </div>

        </section>
    )
}