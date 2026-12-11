import PlatformCard from "./PlatformCard"
import Stats from "./Stats";
import { PLATFORMS } from "../constants/plateforms";
import { useSitesStore } from "../zustand/sites.store";
import { IoInformationCircleOutline } from "react-icons/io5";
import { author, EXTENSION_GITHUB_ISSUES_URL, EXTENSION_GITHUB_URL } from "../constants/constants";

export default function Sites() {

    const { enabledPlatforms, blockAllPlatforms, unblockAllPlatforms, hideShortVideos, toggleHideShortVideos } = useSitesStore();

    const allEnabled = PLATFORMS.length > 0 && enabledPlatforms.length === PLATFORMS.length;

    return (
        <section className="theme-animation space-y-3 min-h-[55vh]">

            <Stats />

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

            {/* ALSO HIDE SHORTS AND REELS */}
            <div className={`flex items-center justify-between gap-4 p-4 rounded-2xl transition-all duration-300 ${hideShortVideos
                ? "bg-neutral-800/80 border border-neutral-500"
                : "bg-neutral-800/40 border border-neutral-700/50"}`}>
                <div>
                    <div className="font-semibold text-white">Also hide Shorts and Reels</div>
                    <div className="text-xs text-neutral-500">
                        On every page of YouTube, Instagram and Facebook (when switched on above). YouTube Shorts open in the normal player.
                    </div>
                </div>
                <button type="button" role="switch" aria-checked={hideShortVideos} aria-label="Also hide Shorts and Reels"
                    onClick={toggleHideShortVideos}
                    className={`relative shrink-0 w-11 h-6 rounded-full transition-all duration-300 cursor-pointer ${hideShortVideos ? "bg-green-500" : "bg-neutral-700/50"}`}>
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-md transition-all duration-300 ${hideShortVideos ? "left-6" : "left-1"}`} />
                </button>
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