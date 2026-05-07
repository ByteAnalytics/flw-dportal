import {
  ActivityTracking,
  ApiConnectionIcon,
  ProcessAutomationIcon,
} from "@/svg";

export const AUTH_SLIDES = [
  {
    tag: "Process Automation",
    title: "Standardize repetitive financial ops workflows",
    description:
      "Run chargeback, reconciliation, and reporting workflows from one place without relying on manual handoffs.",
    stats: [
      { value: "Chargebacks", label: "guided workflows" },
      { value: "Reporting", label: "repeatable runs" },
    ],
    icon: <ProcessAutomationIcon />,
  },
  {
    tag: "Data Sources",
    title: "Use the data sources each process supports",
    description:
      "Some processes rely on file uploads, while others run from configured integration paths. The app now reflects that directly.",
    stats: [
      { value: "Uploads", label: "file-based inputs" },
      { value: "APIs", label: "configured sources" },
    ],
    icon: <ApiConnectionIcon />,
  },
  {
    tag: "Activity Tracking",
    title: "Review runs, outputs, and execution history",
    description:
      "Track process activity, inspect execution results, and download outputs without relying on placeholder operational metrics.",
    stats: [
      { value: "Logs", label: "execution history" },
      { value: "Exports", label: "downloadable outputs" },
    ],
    icon: <ActivityTracking />,
  },
];
