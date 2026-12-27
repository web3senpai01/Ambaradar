import { Directory } from "@/components/Directory";
import { catalog } from "@/data/catalog";

export default function Home() {
  return <Directory catalog={catalog} />;
}
