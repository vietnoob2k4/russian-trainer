import { HistoryDetailScreen } from "@/components/history/history-detail-screen";
export const metadata = { title: "Xem lại bài làm · Russo" };
export default async function HistoryDetailPage({ params }) {
  const { id } = await params;
  return <HistoryDetailScreen id={id} />;
}
