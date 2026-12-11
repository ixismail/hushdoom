import { BsThreads } from "react-icons/bs"
import { FaFacebookF, FaInstagram, FaPinterestP, FaTumblr } from "react-icons/fa"
import { FaXTwitter } from "react-icons/fa6"
import { IoLogoYoutube } from "react-icons/io5"
import { PiSnapchatLogoBold } from "react-icons/pi"
import { SlSocialLinkedin } from "react-icons/sl"
import { TbBrandBluesky, TbBrandReddit } from "react-icons/tb"
import { FaTiktok } from "react-icons/fa6"
import { FaGithub } from "react-icons/fa6"

export const PLATFORMS = [
   { id: "youtube", name: "YouTube", domain: "youtube.com", icon: IoLogoYoutube },
   { id: "instagram", name: "Instagram", domain: "instagram.com", icon: FaInstagram },
   { id: "twitter", name: "Twitter / X", domain: "x.com", icon: FaXTwitter },
   { id: "facebook", name: "Facebook", domain: "facebook.com", icon: FaFacebookF },
   { id: "linkedin", name: "LinkedIn", domain: "linkedin.com", icon: SlSocialLinkedin },
   { id: "threads", name: "Threads", domain: "threads.com", icon: BsThreads },
   { id: "github", name: "GitHub", domain: "github.com", icon: FaGithub },
   { id: "tiktok", name: "TikTok", domain: "tiktok.com", icon: FaTiktok },
   { id: "snapchat", name: "Snapchat", domain: "snapchat.com", icon: PiSnapchatLogoBold },
   { id: "pinterest", name: "Pinterest", domain: "pinterest.com", icon: FaPinterestP },
   { id: "reddit", name: "Reddit", domain: "reddit.com", icon: TbBrandReddit },
   { id: "tumblr", name: "Tumblr", domain: "tumblr.com", icon: FaTumblr },
   { id: "bluesky", name: "Bluesky", domain: "bsky.app", icon: TbBrandBluesky },
]
