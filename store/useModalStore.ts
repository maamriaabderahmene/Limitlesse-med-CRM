import { create } from 'zustand';

interface ModalState {
  callPopupOpen: boolean;
  assignModalOpen: boolean;
  importWizardOpen: boolean;
  exportDialogOpen: boolean;
  activeBusinessId: string | null;
  createSurveyOpen: boolean;
  createClientOpen: boolean;
  addPurchaseOpen: boolean;
  promoteToClientOpen: boolean;
  activeClientId: string | null;
  activeSurveyId: string | null;
  openCallPopup: (businessId: string) => void;
  closeCallPopup: () => void;
  openAssignModal: () => void;
  closeAssignModal: () => void;
  openImportWizard: () => void;
  closeImportWizard: () => void;
  openExportDialog: () => void;
  closeExportDialog: () => void;
  openCreateSurvey: (clientId?: string) => void;
  closeCreateSurvey: () => void;
  openCreateClient: () => void;
  closeCreateClient: () => void;
  openAddPurchase: (clientId: string) => void;
  closeAddPurchase: () => void;
  openPromoteToClient: () => void;
  closePromoteToClient: () => void;
}

export const useModalStore = create<ModalState>((set) => ({
  callPopupOpen: false,
  assignModalOpen: false,
  importWizardOpen: false,
  exportDialogOpen: false,
  activeBusinessId: null,
  createSurveyOpen: false,
  createClientOpen: false,
  addPurchaseOpen: false,
  promoteToClientOpen: false,
  activeClientId: null,
  activeSurveyId: null,
  openCallPopup: (businessId) => set({ callPopupOpen: true, activeBusinessId: businessId }),
  closeCallPopup: () => set({ callPopupOpen: false, activeBusinessId: null }),
  openAssignModal: () => set({ assignModalOpen: true }),
  closeAssignModal: () => set({ assignModalOpen: false }),
  openImportWizard: () => set({ importWizardOpen: true }),
  closeImportWizard: () => set({ importWizardOpen: false }),
  openExportDialog: () => set({ exportDialogOpen: true }),
  closeExportDialog: () => set({ exportDialogOpen: false }),
  openCreateSurvey: (clientId) => set({ createSurveyOpen: true, activeClientId: clientId ?? null }),
  closeCreateSurvey: () => set({ createSurveyOpen: false, activeClientId: null }),
  openCreateClient: () => set({ createClientOpen: true }),
  closeCreateClient: () => set({ createClientOpen: false }),
  openAddPurchase: (clientId) => set({ addPurchaseOpen: true, activeClientId: clientId }),
  closeAddPurchase: () => set({ addPurchaseOpen: false, activeClientId: null }),
  openPromoteToClient: () => set({ promoteToClientOpen: true }),
  closePromoteToClient: () => set({ promoteToClientOpen: false }),
}));
