/** @type {import('next').NextConfig} */
const base = process.env.GITHUB_PAGES === "1" ? "/mujassam" : "";
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  output: "export",
  trailingSlash: true,
  basePath: base,
  env: { NEXT_PUBLIC_BASE_PATH: base },
};
export default nextConfig;
