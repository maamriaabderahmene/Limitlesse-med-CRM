import DashboardShell from '@/components/layout/DashboardShell';
import CallPopup from '@/components/organisms/CallPopup';
import AssignModal from '@/components/organisms/AssignModal';
import ImportWizard from '@/components/organisms/ImportWizard';
import ExportDialog from '@/components/organisms/ExportDialog';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell>
      {children}
      <CallPopup />
      <AssignModal />
      <ImportWizard />
      <ExportDialog />
    </DashboardShell>
  );
}
