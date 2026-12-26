import CampaignDetail from "./campaign-detail";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function CampaignDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <CampaignDetail campaignId={id} />;
}
