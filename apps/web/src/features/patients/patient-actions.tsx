import { Plus } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Modal } from '@/components/ui/modal';
import { PatientFormModal } from './patient-form-modal';
import { PatientSearch } from './patient-search';

interface PatientActions {
  openNewPatient(): void;
  /** Pick a patient, then open the before/after editor (camera + guide). */
  openBeforeAfter(): void;
  /** Quick patient search (also ⌘K / Ctrl+K). */
  openSearch(): void;
}

const PatientActionsContext = createContext<PatientActions | null>(null);

type Dialog = 'new-patient' | 'before-after' | 'search' | null;

/** App-wide quick actions, so the sidebar, bottom bar and home screen share the same dialogs. */
export function PatientActionsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setDialog('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const actions = useMemo<PatientActions>(
    () => ({
      openNewPatient: () => setDialog('new-patient'),
      openBeforeAfter: () => setDialog('before-after'),
      openSearch: () => setDialog('search'),
    }),
    [],
  );

  return (
    <PatientActionsContext.Provider value={actions}>
      {children}

      <PatientFormModal open={dialog === 'new-patient'} onClose={close} />

      <Modal
        open={dialog === 'before-after'}
        onClose={close}
        title="Novo antes e depois"
        description="Escolha o paciente para abrir a câmera com o guia de enquadramento."
      >
        {dialog === 'before-after' && (
          <PatientSearch
            inline
            autoFocus
            onSelect={(patient) => {
              close();
              navigate(`/pacientes/${patient.id}/antes-e-depois`);
            }}
          />
        )}
        <button
          onClick={() => setDialog('new-patient')}
          className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 py-3 text-sm font-medium text-midnight/70 hover:border-brand-300 hover:text-brand-700"
        >
          <Plus className="size-4" /> Cadastrar novo paciente
        </button>
      </Modal>

      <Modal open={dialog === 'search'} onClose={close} title="Buscar paciente">
        {dialog === 'search' && (
          <PatientSearch
            inline
            autoFocus
            onSelect={(patient) => {
              close();
              navigate(`/pacientes/${patient.id}`);
            }}
            onSubmit={(term) => {
              close();
              navigate(`/pacientes?busca=${encodeURIComponent(term)}`);
            }}
          />
        )}
      </Modal>
    </PatientActionsContext.Provider>
  );
}

export function usePatientActions() {
  const context = useContext(PatientActionsContext);
  if (!context) throw new Error('usePatientActions must be used inside <PatientActionsProvider>');
  return context;
}
