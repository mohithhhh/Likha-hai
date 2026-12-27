const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Only this site may use the microphone, never something embedded in it.
  { key: "Permissions-Policy", value: "microphone=(self), geolocation=()" },
];

export default { poweredByHeader: false, headers: async () => [{ source: "/:path*", headers }] };
