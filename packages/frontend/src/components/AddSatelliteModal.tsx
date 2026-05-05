import React, { useState } from 'react';
import { useInjectSatellite } from '../hooks/useSatellites.js';

interface Props {
  onClose: () => void;
}

type FormData = {
  norad_cat_id: string;
  object_id: string;
  object_name: string;
  epoch: string;
  classification_type: 'U' | 'C' | 'S';
  rev_at_epoch: string;
  mean_motion: string;
  eccentricity: string;
  inclination: string;
  ra_of_asc_node: string;
  arg_of_pericenter: string;
  mean_anomaly: string;
  bstar: string;
  mean_motion_dot: string;
  mean_motion_ddot: string;
};

const EMPTY: FormData = {
  norad_cat_id: '',
  object_id: '',
  object_name: '',
  epoch: new Date().toISOString().slice(0, 16),
  classification_type: 'U',
  rev_at_epoch: '0',
  mean_motion: '',
  eccentricity: '',
  inclination: '',
  ra_of_asc_node: '',
  arg_of_pericenter: '',
  mean_anomaly: '',
  bstar: '0',
  mean_motion_dot: '0',
  mean_motion_ddot: '0',
};

function num(v: string): number { return parseFloat(v) || 0; }

export default function AddSatelliteModal({ onClose }: Props): JSX.Element {
  const [form, setForm] = useState<FormData>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const inject = useInjectSatellite();

  function set(field: keyof FormData, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setFieldErrors((e) => ({ ...e, [field]: undefined }));
  }

  function validate(): boolean {
    const errors: Partial<Record<keyof FormData, string>> = {};
    if (!form.norad_cat_id || isNaN(Number(form.norad_cat_id))) errors.norad_cat_id = 'Required integer';
    if (!form.object_id.trim()) errors.object_id = 'Required';
    if (!form.object_name.trim()) errors.object_name = 'Required';
    if (!form.epoch) errors.epoch = 'Required';
    if (!form.mean_motion || isNaN(Number(form.mean_motion))) errors.mean_motion = 'Required number';
    if (form.eccentricity === '' || isNaN(Number(form.eccentricity))) errors.eccentricity = 'Required 0–1';
    if (form.inclination === '' || isNaN(Number(form.inclination))) errors.inclination = 'Required 0–180';
    if (form.ra_of_asc_node === '' || isNaN(Number(form.ra_of_asc_node))) errors.ra_of_asc_node = 'Required 0–360';
    if (form.arg_of_pericenter === '' || isNaN(Number(form.arg_of_pericenter))) errors.arg_of_pericenter = 'Required 0–360';
    if (form.mean_anomaly === '' || isNaN(Number(form.mean_anomaly))) errors.mean_anomaly = 'Required 0–360';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    const epoch = new Date(form.epoch).toISOString();

    inject.mutate(
      {
        norad_cat_id: parseInt(form.norad_cat_id, 10),
        object_id: form.object_id.trim(),
        object_name: form.object_name.trim(),
        epoch,
        classification_type: form.classification_type,
        ephemeris_type: 0,
        element_set_no: 999,
        rev_at_epoch: parseInt(form.rev_at_epoch, 10) || 0,
        orbital_params: {
          mean_motion: num(form.mean_motion),
          eccentricity: num(form.eccentricity),
          inclination: num(form.inclination),
          ra_of_asc_node: num(form.ra_of_asc_node),
          arg_of_pericenter: num(form.arg_of_pericenter),
          mean_anomaly: num(form.mean_anomaly),
          bstar: num(form.bstar),
          mean_motion_dot: num(form.mean_motion_dot),
          mean_motion_ddot: num(form.mean_motion_ddot),
        },
      },
      { onSuccess: onClose },
    );
  }

  const Field = ({ id, label, placeholder }: { id: keyof FormData; label: string; placeholder?: string }) => (
    <div>
      <label>{label}</label>
      <input
        value={form[id]}
        onChange={(e) => set(id, e.target.value)}
        placeholder={placeholder}
        style={fieldErrors[id] ? { borderColor: 'var(--danger)' } : {}}
      />
      {fieldErrors[id] && <p className="err">{fieldErrors[id]}</p>}
    </div>
  );

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>Inject Satellite Record</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <Field id="object_name" label="Object Name" placeholder="STARLINK-1234" />
            <Field id="object_id" label="Object ID (Intl. Designation)" placeholder="2024-001A" />
            <Field id="norad_cat_id" label="NORAD Cat ID" placeholder="99999" />
            <div>
              <label>Classification</label>
              <select
                value={form.classification_type}
                onChange={(e) => set('classification_type', e.target.value as 'U' | 'C' | 'S')}
              >
                <option value="U">U — Unclassified</option>
                <option value="C">C — Classified</option>
                <option value="S">S — Secret</option>
              </select>
            </div>
            <div className="full">
              <label>Epoch (UTC)</label>
              <input
                type="datetime-local"
                value={form.epoch}
                onChange={(e) => set('epoch', e.target.value)}
                style={fieldErrors.epoch ? { borderColor: 'var(--danger)' } : {}}
              />
              {fieldErrors.epoch && <p className="err">{fieldErrors.epoch}</p>}
            </div>
            <Field id="mean_motion" label="Mean Motion (rev/day)" placeholder="14.5" />
            <Field id="eccentricity" label="Eccentricity (0–1)" placeholder="0.001" />
            <Field id="inclination" label="Inclination (°)" placeholder="45.0" />
            <Field id="ra_of_asc_node" label="RAAN (°)" placeholder="180.0" />
            <Field id="arg_of_pericenter" label="Arg. of Pericenter (°)" placeholder="90.0" />
            <Field id="mean_anomaly" label="Mean Anomaly (°)" placeholder="180.0" />
            <Field id="bstar" label="BSTAR" placeholder="0.0001" />
            <Field id="mean_motion_dot" label="Mean Motion Dot" placeholder="0.0" />
            <Field id="mean_motion_ddot" label="Mean Motion DotDot" placeholder="0.0" />
            <Field id="rev_at_epoch" label="Rev at Epoch" placeholder="0" />
          </div>

          {inject.isError && (
            <p className="err" style={{ marginTop: 12 }}>
              {(inject.error as Error)?.message || 'Injection failed'}
            </p>
          )}

          <div className="form-actions">
            <button type="button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary" disabled={inject.isPending}>
              {inject.isPending ? 'Injecting...' : 'Inject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
