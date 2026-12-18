// Coordinates are approximate. Sissu is the help point on the North Portal side.
export const SHELTERS: { name: string; lat: number; lon: number; phone?: string; sourceUrl: string }[] = [
  {
    name: "Manali Police Station",
    lat: 32.2396,
    lon: 77.1887,
    phone: "01902-252326",
    sourceUrl: "https://hpsdma.hp.gov.in/admnis/admin/showimg.aspx?ID=4081#page=28",
  },
  {
    name: "Solang Mountaineering Institute",
    lat: 32.3166,
    lon: 77.1563,
    sourceUrl: "https://tcp.hp.gov.in/Application/uploadDocuments/devlopmentPlan/PlanDoc020170325_162244.pdf#page=43",
  },
  {
    name: "South Portal Fire Post",
    lat: 32.3638,
    lon: 77.1332,
    sourceUrl: "https://sic.hp.gov.in/showfile.aspx?fgid1=9d765d2e-bfe8-4fb6-b47c-4874ef4a9aa4#page=41",
  },
  {
    name: "Sissu Primary Health Centre",
    lat: 32.4689,
    lon: 77.1323,
    sourceUrl: "https://hplahaulspiti.nic.in/facilities/",
  },
];

export const NUMBERS: { label: string; phone: string; sourceUrl: string }[] = [
  {
    label: "National emergency",
    phone: "112",
    sourceUrl: "https://roadsafety.hp.gov.in/storage/files/Books%20on%20Road%20Safety/15.%20%20%20%20%20ROAD%20ACCIDENT%20BOOK%202020%20-%2021.pdf#page=79",
  },
  {
    label: "DDMA Kullu",
    phone: "01902-225630",
    sourceUrl: "https://hpkullu.nic.in/disaster-management/",
  },
  {
    label: "DDMA Lahaul-Spiti",
    phone: "01900-202509",
    sourceUrl: "https://hpsdma.hp.gov.in/admnis/admin/showimg.aspx?ID=4081#page=71",
  },
  {
    label: "Manali Police",
    phone: "01902-252326",
    sourceUrl: "https://hpsdma.hp.gov.in/admnis/admin/showimg.aspx?ID=4081#page=28",
  },
  {
    label: "Lahaul Police (Keylong)",
    phone: "01900-222223",
    sourceUrl: "https://hplahaulspiti.nic.in/facilities/",
  },
];

export const COLD_STEPS: string[] = [
  "Stay with your vehicle. Put on dry layers and use blankets.",
  "Clear snow from the exhaust before running the engine to prevent carbon monoxide poisoning.",
  "Run the engine for about 10 minutes each hour for heat. Crack a window while it runs.",
  "Use the cabin light at night while the engine runs so rescuers can see you.",
  "Call 112 if anyone is unwell.",
];
