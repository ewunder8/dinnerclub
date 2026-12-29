import LinkProblem from "@/components/LinkProblem";

export default function NotFound() {
  return <LinkProblem title="Nothing here" message="This page doesn't exist, or you don't have access to it." action={{ href: "/dashboard", label: "Go to the dashboard" }} />;
}
