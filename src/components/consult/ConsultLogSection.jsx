import { useState } from 'react';
import { createConsultLog, deleteConsultLog, updateConsultLog } from '../../api/consultApi';
import { CalendarIcon, ChevronIcon, PlusIcon } from './ConsultIcons';
import SectionHeader, { EditActions } from './SectionHeader';
import { formatDateTime, isBlank } from './consultFormat';
import styles from './ConsultDetail.module.css';

/**
 * 상담 일자는 서버가 넣고, 최근 순 정렬도 서버에서 한다.
 * 목록은 한 줄 요약만 보이고, 누르면 그 아래에 전체 내용이 펼쳐진다 (한 번에 하나만).
 */
export default function ConsultLogSection({ courseStudentId, logs, onChanged }) {
  // 새 상담 입력값 (null이면 입력 칸 닫힘)
  const [newDesc, setNewDesc] = useState(null);
  const [openId, setOpenId] = useState(null);
  // 수정 중인 상담 { id, desc }
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onChanged();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const register = async () => {
    if (await run(() => createConsultLog(courseStudentId, newDesc.trim()))) setNewDesc(null);
  };

  const saveEdit = async () => {
    if (await run(() => updateConsultLog(editing.id, editing.desc.trim()))) setEditing(null);
  };

  const remove = async (id) => {
    if (!window.confirm('상담 내용을 삭제할까요?')) return;
    if (await run(() => deleteConsultLog(id))) setOpenId(null);
  };

  const toggle = (id) => {
    setOpenId(openId === id ? null : id);
    setError('');
  };

  return (
    <section className={styles.section}>
      <SectionHeader title="상담내용">
        {newDesc == null && (
          <button
            type="button"
            className={styles.outlineButton}
            onClick={() => {
              setNewDesc('');
              setError('');
            }}
          >
            <PlusIcon />새 상담내용 등록
          </button>
        )}
      </SectionHeader>

      {newDesc != null && (
        <div className={styles.logCard}>
          <textarea
            className={styles.logInput}
            value={newDesc}
            placeholder="상담 내용을 입력해주세요."
            aria-label="새 상담 내용"
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <EditActions
            saving={busy}
            saveLabel="등록"
            saveDisabled={isBlank(newDesc)}
            onCancel={() => setNewDesc(null)}
            onSave={register}
          />
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      {logs.length === 0 ? (
        <p className={styles.emptyText}>등록된 상담 내용이 없습니다.</p>
      ) : (
        <ul className={styles.logs}>
          {logs.map((log) => {
            const open = openId === log.id;
            const panelId = `consult-log-${log.id}`;
            return (
              <li key={log.id} className={styles.logItem}>
                {/* 수정 중에는 입력한 내용이 사라지지 않게 다른 줄을 못 누르게 한다 */}
                <button
                  type="button"
                  className={open ? styles.logRowOpen : styles.logRow}
                  aria-expanded={open}
                  aria-controls={panelId}
                  disabled={editing != null}
                  onClick={() => toggle(log.id)}
                >
                  <span className={styles.logDate}>
                    <CalendarIcon />
                    {formatDateTime(log.consultDate)}
                  </span>
                  <span className={styles.logPreview}>{log.consultDesc}</span>
                  <ChevronIcon />
                </button>

                {open && (
                  <div id={panelId} className={styles.logPanel}>
                    {editing?.id === log.id ? (
                      <>
                        <textarea
                          className={styles.logInput}
                          value={editing.desc}
                          aria-label="상담 내용 수정"
                          onChange={(e) => setEditing({ id: log.id, desc: e.target.value })}
                        />
                        <EditActions
                          saving={busy}
                          saveDisabled={isBlank(editing.desc)}
                          onCancel={() => setEditing(null)}
                          onSave={saveEdit}
                        />
                      </>
                    ) : (
                      <>
                        <p className={styles.logText}>{log.consultDesc}</p>
                        <div className={styles.logActions}>
                          {log.mdfyDt && (
                            <span className={styles.logModified}>
                              수정: {formatDateTime(log.mdfyDt)}
                            </span>
                          )}
                          <button
                            type="button"
                            className={styles.textButton}
                            disabled={busy}
                            onClick={() => {
                              setEditing({ id: log.id, desc: log.consultDesc ?? '' });
                              setError('');
                            }}
                          >
                            수정
                          </button>
                          <button
                            type="button"
                            className={styles.textButtonDanger}
                            disabled={busy}
                            onClick={() => remove(log.id)}
                          >
                            삭제
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
