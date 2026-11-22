'use client';

import { useState, useEffect } from 'react';
import { useIntake, useService } from '../../lib/store';
import { fingerprintAnswers, isNoteStale } from '../../lib/noteFingerprint';
import { stepsForVisit, stepIndex, VISIT_LABEL } from '../../lib/flows';
import { useLang, makeT, COMMON, tx } from '../../lib/i18n';
import { submitIntake, fetchStatus, finalizeSubmission, requestRewrite } from '../../lib/submitClient';
import { IS_PRODUCTION_TIER } from '../../lib/deploymentTier';
import { useScrollTopOn } from '../../lib/scrollTop';
import { CONSENT_ITEMS, consentTextVia, consentComplete, signatureDrawn } from '../../lib/consent';
import SignaturePad from '../SignaturePad';
import EducationOffer from '../EducationOffer';
import ElaborateOffer from '../ElaborateOffer';
import { GROWTH_STRINGS, MENARCHE_ONSET } from './peds/Growth';

// Patient-facing UI strings for this component (display-only translation).
const LOCAL = {
  // After submitting: going back to change an answer, and sending the change.
  'Need to change something?': { es: '¿Necesita cambiar algo?', zh: '需要修改内容吗？' },
  'Go back and edit your answers': { es: 'Volver y editar sus respuestas', zh: '返回修改您的答案' },
  'The office already has your form. If you change an answer, use the Send my changes button at the bottom of this page so the office gets the new version.': {
    es: 'El consultorio ya tiene su formulario. Si cambia una respuesta, use el botón Enviar mis cambios al final de esta página para que el consultorio reciba la nueva versión.',
    zh: '诊室已经收到您的表格。如果您修改了答案，请使用本页底部的“发送我的修改”按钮，以便诊室收到新版本。',
  },
  'Send my changes': { es: 'Enviar mis cambios', zh: '发送我的修改' },
  'Sending your changes…': { es: 'Enviando sus cambios…', zh: '正在发送您的修改……' },
  'Nothing to change': { es: 'No hay nada que cambiar', zh: '没有需要修改的内容' },
  'Your changes were sent to the office.': { es: 'Sus cambios se enviaron al consultorio.', zh: '您的修改已发送给诊室。' },
  'Could not send your changes. Please try again in a moment.': {
    es: 'No se pudieron enviar sus cambios. Inténtelo de nuevo en un momento.',
    zh: '无法发送您的修改。请稍后再试。',
  },
  'What you told the office on the phone is already with them; it is joined with this form when you submit.': {
    es: 'Lo que le dijo al consultorio por teléfono ya lo tienen; se une a este formulario cuando lo envíe.',
    zh: '您在电话中告诉诊室的内容诊室已经收到；提交后会与本表格合并。',
  },
  // Header
  'Review & Submit': { es: 'Revisar y enviar', zh: '审核并提交' },
  'Please review your information below. You can go back to any section to make changes. When everything looks correct, submit your intake form.': {
    es: 'Revise su información a continuación. Puede volver a cualquier sección para hacer cambios. Cuando todo esté correcto, envíe su formulario de admisión.',
    zh: '请在下方核对您的信息。您可以返回任何部分进行修改。确认无误后，请提交您的入院表。',
  },

  // Section titles
  'Patient Information': { es: 'Información del paciente', zh: '患者信息' },
  'Type of Visit': { es: 'Tipo de visita', zh: '就诊类型' },
  'Work Injury & Claim': { es: 'Lesión laboral y reclamo', zh: '工伤与理赔' },
  'The Accident & Your Claim': { es: 'El accidente y su reclamo', zh: '事故与您的索赔' },
  'Type': { es: 'Tipo', zh: '类型' },
  'Attorney': { es: 'Abogado', zh: '律师' },
  'Since Your Last Visit': { es: 'Desde su última visita', zh: '自上次就诊以来' },
  'Your Surgery & Recovery': { es: 'Su cirugía y recuperación', zh: '您的手术与康复' },
  'Visit': { es: 'Visita', zh: '就诊' },
  'Claim number': { es: 'Número de reclamo', zh: '理赔编号' },
  'Date of injury': { es: 'Fecha de la lesión', zh: '受伤日期' },
  'Employer': { es: 'Empleador', zh: '雇主' },
  'Working now': { es: 'Trabaja actualmente', zh: '目前工作状态' },
  'Last visit': { es: 'Última visita', zh: '上次就诊' },
  'Compared with last visit': { es: 'En comparación con la última visita', zh: '与上次就诊相比' },
  'Pain today': { es: 'Dolor hoy', zh: '今日疼痛' },
  'Tried since': { es: 'Probado desde entonces', zh: '期间尝试过' },
  'Operation': { es: 'Operación', zh: '手术' },
  'Date of surgery': { es: 'Fecha de la cirugía', zh: '手术日期' },
  'Incision': { es: 'Incisión', zh: '切口' },
  'Pain vs. before surgery': { es: 'Dolor vs. antes de la cirugía', zh: '与术前相比的疼痛' },
  'Chief Complaint': { es: 'Motivo principal de consulta', zh: '主诉' },
  'Your main concern': { es: 'Su preocupación principal', zh: '您的主要问题' },
  'Your symptoms and what you have tried': { es: 'Sus síntomas y lo que ha probado', zh: '您的症状和已尝试的治疗' },
  'Symptom Details & Treatment History': { es: 'Detalles de los síntomas e historial de tratamiento', zh: '症状详情与治疗史' },
  'Past Medical History': { es: 'Antecedentes médicos', zh: '既往病史' },
  'Past Surgical History': { es: 'Antecedentes quirúrgicos', zh: '既往手术史' },
  'Medications': { es: 'Medicamentos', zh: '用药' },
  'Allergies': { es: 'Alergias', zh: '过敏史' },
  'Social History': { es: 'Historia social', zh: '社会史' },
  'Family History': { es: 'Antecedentes familiares', zh: '家族史' },
  'Family history': { es: 'Antecedentes familiares', zh: '家族史' },
  'Review of Systems': { es: 'Revisión por sistemas', zh: '系统回顾' },
  'Outcome Questionnaires': { es: 'Cuestionarios de resultados', zh: '结果问卷' },

  // Field labels
  'Name': { es: 'Nombre', zh: '姓名' },
  'DOB': { es: 'Fecha de nacimiento', zh: '出生日期' },
  'Gender': { es: 'Género', zh: '性别' },
  'Phone': { es: 'Teléfono', zh: '电话' },
  'Visit reason': { es: 'Motivo de la visita', zh: '就诊原因' },
  'Main concern': { es: 'Preocupación principal', zh: '主要问题' },
  'Duration': { es: 'Duración', zh: '持续时间' },
  'Symptom areas': { es: 'Áreas de síntomas', zh: '症状部位' },
  'Problems described': { es: 'Problemas descritos', zh: '已描述的问题' },
  'AI conversation messages': { es: 'Mensajes de conversación con IA', zh: 'AI 对话消息数' },
  'Injections recorded': { es: 'Inyecciones registradas', zh: '已记录的注射' },
  'Conditions': { es: 'Afecciones', zh: '疾病状况' },
  'Implanted devices': { es: 'Dispositivos implantados', zh: '植入设备' },
  'Surgeries': { es: 'Cirugías', zh: '手术' },
  'Current medications': { es: 'Medicamentos actuales', zh: '当前用药' },
  'Tobacco': { es: 'Tabaco', zh: '烟草' },
  'Occupation': { es: 'Ocupación', zh: '职业' },
  'Work status': { es: 'Situación laboral', zh: '工作状态' },
  'Completed': { es: 'Completado', zh: '已完成' },
  'Questionnaires': { es: 'Cuestionarios', zh: '问卷' },

  // Field values shown in review
  'None listed': { es: 'Ninguno indicado', zh: '未列出' },
  'None': { es: 'Ninguno', zh: '无' },
  'No medications': { es: 'Sin medicamentos', zh: '无用药' },
  'No Known Drug Allergies (NKDA)': { es: 'Sin alergias a medicamentos conocidas (NKDA)', zh: '无已知药物过敏 (NKDA)' },
  'Not specified': { es: 'No especificado', zh: '未指定' },
  'No relevant history': { es: 'Sin antecedentes relevantes', zh: '无相关病史' },
  'None applicable': { es: 'No aplica', zh: '不适用' },
  'Not completed': { es: 'No completado', zh: '未完成' },
  'Partial': { es: 'Parcial', zh: '部分完成' },

  // A child's visit
  'Completed by': { es: 'Completado por', zh: '填写人' },
  'The patient': { es: 'El paciente', zh: '患者本人' },
  'Mother': { es: 'Madre', zh: '母亲' },
  'Father': { es: 'Padre', zh: '父亲' },
  'Stepmother': { es: 'Madrastra', zh: '继母' },
  'Stepfather': { es: 'Padrastro', zh: '继父' },
  'Grandmother': { es: 'Abuela', zh: '祖母／外祖母' },
  'Grandfather': { es: 'Abuelo', zh: '祖父／外祖父' },
  'Legal Guardian': { es: 'Tutor legal', zh: '法定监护人' },
  'Foster Parent': { es: 'Padre o madre de acogida', zh: '寄养家长' },
  'Other': { es: 'Otro', zh: '其他' },
  'Weight': { es: 'Peso', zh: '体重' },
  'Periods': { es: 'Menstruación', zh: '月经' },
  'Growth spurt': { es: 'Estirón', zh: '快速长高' },
  'Handedness': { es: 'Mano dominante', zh: '惯用手' },
  'Sports': { es: 'Deportes', zh: '运动' },
  'Clinical photos': { es: 'Fotos clínicas', zh: '临床照片' },
  'Photos': { es: 'Fotos', zh: '照片' },
  '{n} attached': { es: '{n} adjuntas', zh: '已附 {n} 张' },
  'None added': { es: 'Ninguna agregada', zh: '未添加' },
  'Additional details': { es: 'Detalles adicionales', zh: '其他详情' },

  // Card action
  'Edit': { es: 'Editar', zh: '编辑' },

  // Disclaimer
  'By submitting this form, you confirm that the information provided is accurate to the best of your knowledge. This intake form is for information gathering only and does not constitute medical advice or replace a direct medical evaluation. Your surgeon will review this information and may ask additional questions during your visit.': {
    es: 'Al enviar este formulario, usted confirma que la información proporcionada es precisa según su leal saber y entender. Este formulario de admisión es solo para recopilar información y no constituye asesoramiento médico ni reemplaza una evaluación médica directa. Su cirujano revisará esta información y puede hacer preguntas adicionales durante su visita.',
    zh: '提交本表即表示您确认所提供的信息在您所知范围内准确无误。本入院表仅用于收集信息，不构成医疗建议，也不能替代直接的医疗评估。您的外科医生将审阅这些信息，并可能在就诊时提出更多问题。',
  },

  // Acknowledgments
  'Acknowledgment and signature': { es: 'Reconocimiento y firma', zh: '确认与签名' },
  'Please read and check each statement, then type your name as your signature.': {
    es: 'Lea y marque cada declaración y luego escriba su nombre como firma.',
    zh: '请阅读并勾选每项声明，然后输入您的姓名作为签名。',
  },
  'Type your full name as your signature *': { es: 'Escriba su nombre completo como firma *', zh: '请输入您的全名作为签名 *' },
  'Your full name': { es: 'Su nombre completo', zh: '您的全名' },
  'If you are completing this for the patient': { es: 'Si completa este formulario por el paciente', zh: '如果您是代患者填写' },
  'Your name': { es: 'Su nombre', zh: '您的姓名' },
  'Relationship to the patient': { es: 'Relación con el paciente', zh: '与患者的关系' },
  'Check every statement and type your name to enable Submit.': {
    es: 'Marque todas las declaraciones y escriba su nombre para habilitar Enviar.',
    zh: '勾选所有声明并输入您的姓名后即可提交。',
  },
  'By submitting this form you confirm the acknowledgments above. Your signature, the date and time, and your answers are kept with your record.': {
    es: 'Al enviar este formulario confirma los reconocimientos anteriores. Su firma, la fecha y hora y sus respuestas se guardan en su expediente.',
    zh: '提交本表格即表示您确认上述声明。您的签名、日期时间和回答将保存在您的记录中。',
  },

  // Error / submit
  'Failed to generate summary. Your data has been saved. Please try again.': {
    es: 'No se pudo generar el resumen. Sus datos se han guardado. Por favor, inténtelo de nuevo.',
    zh: '无法生成摘要。您的数据已保存。请重试。',
  },
  'Generating Summary...': { es: 'Generando resumen...', zh: '正在生成摘要...' },
  'Saving your answers…': { es: 'Guardando sus respuestas…', zh: '正在保存您的回答……' },
  'Uploading your records ({done} of {total})…': { es: 'Subiendo sus registros ({done} de {total})…', zh: '正在上传您的记录（第 {done} 个，共 {total} 个）……' },
  'Writing your summary…': { es: 'Redactando su resumen…', zh: '正在撰写您的摘要……' },
  'Your form has been received. Your summary is still being prepared — this page will update by itself.': {
    es: 'Su formulario ha sido recibido. Su resumen todavía se está preparando; esta página se actualizará sola.',
    zh: '您的表格已收到。您的摘要仍在准备中——本页面会自动更新。',
  },
  'The office has received your form.': { es: 'El consultorio ha recibido su formulario.', zh: '诊所已收到您的表格。' },
  'This form gathers information only; it is not medical advice and does not replace an in-person evaluation.': {
    es: 'Este formulario solo recopila información; no es consejo médico ni reemplaza una evaluación en persona.',
    zh: '本表格仅用于收集信息；它不是医疗建议，也不能替代当面评估。',
  },
  'Could not submit the form. Your answers are saved on this device — please try again in a moment.': {
    es: 'No se pudo enviar el formulario. Sus respuestas están guardadas en este dispositivo; inténtelo de nuevo en un momento.',
    zh: '无法提交表格。您的回答已保存在本设备上，请稍后重试。',
  },
  'Submit Intake Form': { es: 'Enviar formulario de admisión', zh: '提交入院表' },

  // Submitted view
  'Thank you so much for completing this.': { es: 'Muchas gracias por completar este formulario.', zh: '非常感谢您完成这份表格。' },
  'We know it took real time and care. Everything you shared is saved, and you are all set for now.': {
    es: 'Sabemos que le tomó tiempo y dedicación. Todo lo que compartió está guardado y, por ahora, no necesita hacer nada más.',
    zh: '我们知道这需要您花费时间和心力。您分享的一切都已保存，目前您无需再做任何事情。',
  },
  'Our office will contact you within two business days to schedule your consultation.': {
    es: 'Nuestra oficina se comunicará con usted en un plazo de dos días hábiles para programar su consulta.',
    zh: '我们的办公室将在两个工作日内与您联系，安排您的会诊。',
  },
  'We look forward to seeing you at your upcoming visit.': {
    es: 'Esperamos verle en su próxima visita.',
    zh: '我们期待在您的下次就诊时见到您。',
  },
  'What you told us': { es: 'Lo que nos contó', zh: '您告诉我们的内容' },
  'I have read these and agree to all of them': { es: 'Las he leído y estoy de acuerdo con todas', zh: '我已阅读并全部同意' },
  'Will bring the list': { es: 'Traerá la lista', zh: '会带药物清单' },
  'Your intake is complete.': { es: 'Su formulario está completo.', zh: '您的登记表已完成。' },
  'Thank you for taking the time to fill it out. The office has it, and there is nothing more for you to do right now.': { es: 'Gracias por tomarse el tiempo de completarlo. La oficina ya lo tiene y no necesita hacer nada más por ahora.', zh: '感谢您抽出时间填写。诊所已收到，您现在无需再做任何事情。' },
  'We are putting together a summary of what you shared. This usually takes about a minute; this page will update on its own.': {
    es: 'Estamos preparando un resumen de lo que compartió. Suele tardar alrededor de un minuto; esta página se actualizará sola.',
    zh: '我们正在整理您所分享内容的摘要。通常需要大约一分钟，本页面会自动更新。',
  },
  'Start a new form': { es: 'Comenzar un formulario nuevo', zh: '开始新的表格' },
  'Thank You!': { es: '¡Gracias!', zh: '谢谢！' },
  "Your intake form has been submitted successfully. Your surgeon's team will review your information before your visit.": {
    es: 'Su formulario de admisión se ha enviado correctamente. El equipo de su cirujano revisará su información antes de su visita.',
    zh: '您的入院表已成功提交。您的外科团队将在您就诊前审阅您的信息。',
  },
  'Submitted at': { es: 'Enviado el', zh: '提交时间' },
  'Important Reminders': { es: 'Recordatorios importantes', zh: '重要提醒' },
  'Your Clinical Summary': { es: 'Su resumen clínico', zh: '您的临床摘要' },
  'Body diagram you drew': { es: 'Diagrama corporal que dibujó', zh: '您绘制的身体图示' },
  'No pain. Nothing marked on the body diagram.': { es: 'Sin dolor. No marcó nada en el diagrama corporal.', zh: '没有疼痛。身体图上未作任何标记。' },
  'Clinical Summary (Preview)': { es: 'Resumen clínico (vista previa)', zh: '临床摘要（预览）' },
  'Copied!': { es: '¡Copiado!', zh: '已复制！' },
  'Copy Note': { es: 'Copiar nota', zh: '复制病历' },
  'Open Clinician Dashboard': { es: 'Abrir panel del médico', zh: '打开临床医生面板' },
  'Start New Intake': { es: 'Iniciar nueva admisión', zh: '开始新的入院' },
  'This will clear all data and start a new patient intake form. Are you sure?': {
    es: 'Esto borrará todos los datos e iniciará un nuevo formulario de admisión. ¿Está seguro?',
    zh: '这将清除所有数据并开始一份新的患者入院表。您确定吗？',
  },
  'The clinician dashboard provides a full structured summary for your care team.': {
    es: 'El panel del médico proporciona un resumen estructurado completo para su equipo de atención.',
    zh: '临床医生面板为您的护理团队提供完整的结构化摘要。',
  },
};

export default function FinalReview({ onBack, onGoToStep }) {
  const { data, setSubmitted, setSummary, setRedFlags, setNested } = useIntake();
  // The regions, operations, red-flag rules and questionnaire summaries of
  // this intake's service (lib/service.js).
  const service = useService();
  const { SYMPTOM_REGIONS } = service.constants;
  const { sortOperations, describeOperation } = service.operations;
  const { detectRedFlags } = service.redFlags;
  const lang = useLang();
  const t = makeT({ ...COMMON, ...GROWTH_STRINGS, ...LOCAL }, lang);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitted, setIsSubmittedLocal] = useState(!!data.submittedAt);
  // After submitting, the patient can come back to this page to change an
  // answer: `editing` opens it from the thank-you, `changesSent` confirms it.
  const [editing, setEditing] = useState(false);
  const [changesSent, setChangesSent] = useState(false);
  useScrollTopOn(editing);
  const [showSummary, setShowSummary] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const consentOk = consentComplete(data.consent) && signatureDrawn(data.consent);
  // A child's visit: the parent or guardian who answered, and the growth step.
  const child = service.patient === 'child';
  const g = data.demographics?.guardian || {};
  const byParent = child && g.completedBy !== 'patient';
  const gr = data.demographics?.growth || {};

  /**
   * Submit for real: store the answers server-side, upload the attached
   * records, then wait for the office's worker to write the note. The
   * answers are safe as soon as the first call returns, so a closed tab or a
   * slow model never loses the patient's work.
   */
  const handleSubmit = async () => {
    if (!consentOk) return;
    setIsGenerating(true);
    setError('');
    const flags = detectRedFlags(data);
    setRedFlags(flags);
    const fingerprint = fingerprintAnswers(data);
    // The signature is dated the moment the patient submits.
    const signedAt = data.consent?.signedAt || new Date().toISOString();
    const consent = { ...(data.consent || {}), signedAt };
    // A parent who named themselves on the first page signs for the child
    // unless someone else was typed under the signature.
    if (byParent) {
      if (!consent.representativeName && g.name) consent.representativeName = g.name;
      if (!consent.representativeRelationship && g.relationship) consent.representativeRelationship = g.relationship;
    }
    const signed = { ...data, consent };
    setNested('consent.signedAt', signedAt);
    if (consent.representativeName !== data.consent?.representativeName) setNested('consent.representativeName', consent.representativeName);
    if (consent.representativeRelationship !== data.consent?.representativeRelationship) setNested('consent.representativeRelationship', consent.representativeRelationship);

    try {
      let sub = data.submission;
      if (!sub?.id) {
        setProgress(t('Saving your answers…'));
        const r = await submitIntake(signed, {
          onProgress: (p) => {
            if (p.phase === 'uploading') {
              setProgress(t('Uploading your records ({done} of {total})…').replace('{done}', String(Math.min(p.done + 1, p.total))).replace('{total}', String(p.total)));
            } else setProgress(t('Saving your answers…'));
          },
        });
        sub = { id: r.id, token: r.token, submittedAt: new Date().toISOString(), uploaded: r.uploaded, skipped: r.skipped };
        setNested('submission', sub);
      } else {
        // A previous attempt stored the answers but did not get to the end;
        // finishing is idempotent, so just ask again.
        await finalizeSubmission(sub.id, sub.token).catch(() => {});
      }
      // The office's worker writes the note in the background. The patient is
      // not shown it, so the thank-you does not wait for it. (The prototype
      // tier's clinician page reads the note from this browser, so there the
      // submitted view fetches it when it is ready.)
      setSummary({ narrative: '', generatedAt: null, redFlags: flags, sourceFingerprint: fingerprint, pending: !IS_PRODUCTION_TIER });
      setSubmitted();
      setIsSubmittedLocal(true);
      setIsGenerating(false);
      setProgress('');
      return;
    } catch (err) {
      // Keep the id of a submission whose answers were stored, so a retry
      // finishes it rather than filing the patient a second time.
      if (err?.submission) setNested('submission', { ...err.submission, submittedAt: new Date().toISOString() });
      if (IS_PRODUCTION_TIER) {
        setError(err?.message || t('Could not submit the form. Your answers are saved on this device — please try again in a moment.'));
        setIsGenerating(false);
        setProgress('');
        return;
      }
      // Prototype hosting without a writable store (the Vercel demo): fall
      // back to generating the note directly, as before.
    }

    try {
      const res = await fetch('/api/generate-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intakeData: signed }),
      });
      const result = await res.json();
      if (result.error || !result.summary) {
        setError(result.error || t('Failed to generate summary. Your data has been saved. Please try again.'));
      } else {
        setSummary({ narrative: result.summary, generatedAt: new Date().toISOString(), redFlags: flags, sourceFingerprint: fingerprint });
        setSubmitted();
        setIsSubmittedLocal(true);
      }
    } catch (err) {
      setError(t('Failed to generate summary. Your data has been saved. Please try again.'));
    } finally {
      setIsGenerating(false);
      setProgress('');
    }
  };

  /**
   * The form was already submitted and the patient changed an answer: store
   * the new answers under the same submission and have the office's worker
   * rewrite its note and send the chart the new version. Nothing is filed twice.
   */
  const handleResend = async () => {
    setIsGenerating(true);
    setError('');
    setProgress(t('Sending your changes…'));
    const flags = detectRedFlags(data);
    setRedFlags(flags);
    try {
      const sub = data.submission;
      if (sub?.id && sub?.token) {
        await requestRewrite(sub.id, sub.token, { intakeData: data, noteCorrections: data.noteCorrections || [] });
      }
      setSummary({ ...(data.generatedSummary || {}), redFlags: flags, sourceFingerprint: fingerprintAnswers(data), revisedAt: new Date().toISOString() });
      setChangesSent(true);
      setEditing(false);
    } catch {
      setError(t('Could not send your changes. Please try again in a moment.'));
    } finally {
      setIsGenerating(false);
      setProgress('');
    }
  };

  // Red flags detected
  const currentFlags = detectRedFlags(data);

  // The steps this kind of visit went through; cards and "Edit" links are
  // looked up by step id, since the position depends on the visit type.
  const visitType = data.visit?.type || '';
  const steps = stepsForVisit(visitType, service, data);
  const has = (id) => stepIndex(steps, id) >= 0;
  const go = (id) => onGoToStep(Math.max(0, stepIndex(steps, id)));
  const wc = data.visit?.wc || {};
  const pi = data.visit?.pi || {};
  const fu = data.visit?.followup || {};
  const po = data.visit?.postop || {};
  const regionsLabel = (data.chiefComplaint.symptomRegions || []).map(id =>
    t(SYMPTOM_REGIONS.find(r => r.id === id)?.label)).filter(Boolean).join(', ');

  // The growth step's answers, as the parent sees them.
  const onsetLabel = MENARCHE_ONSET.find(([id]) => id === gr.menarcheOnset)?.[1];
  const growthItems = [
    { label: 'Height', value: gr.heightFeet || gr.heightInches ? `${gr.heightFeet || 0} ${t('ft')} ${gr.heightInches || 0} ${t('in')}` : '' },
    { label: 'Weight', value: gr.weightLbs ? `${gr.weightLbs} lbs` : '' },
    ...(gr.hasMenarche ? [{ label: 'Periods', value: gr.hasMenarche === 'yes' ? [t('Yes'), onsetLabel && t(onsetLabel)].filter(Boolean).join(' · ') : t('No') }] : []),
    { label: 'Growth spurt', value: { yes: t('Yes'), no: t('No'), unsure: t('Unsure') }[gr.recentGrowthSpurt] || '' },
    { label: 'Handedness', value: gr.handedness ? t(gr.handedness) : '' },
    { label: 'School', value: [gr.grade, gr.school].filter(Boolean).join(' · ') },
    { label: 'Sports', value: [...(gr.sports || []).map((s) => t(s)), gr.otherActivities].filter(Boolean).join(', ') },
  ];
  const photos = (data.documents || []).filter((x) => x.category === 'clinical_photo');

  // What the service adds to the review (lib/services/<service>/extras.js
  // reviewItems): [{ label, value, step }], one card per run of the same
  // step, after the shared cards. The pediatric services fill these in.
  let extraItems = [];
  try { extraItems = service.extras?.reviewItems?.(data, t) || []; } catch { extraItems = []; }
  const extraCards = [];
  for (const item of extraItems) {
    if (!item || !item.label) continue;
    const last = extraCards[extraCards.length - 1];
    if (last && last.step === item.step) last.items.push(item);
    else extraCards.push({ step: item.step, items: [item] });
  }

  // Already submitted: the thank-you, unless the patient opened this page to
  // change an answer, or has changed one since the office last received the
  // form (then this page stays up until the change is sent).
  const resending = isSubmitted && !!data.generatedSummary;
  const changed = resending && isNoteStale(data, data.generatedSummary);
  if (resending && !editing && !changed) {
    return <SubmittedView data={data} onEdit={() => { setChangesSent(false); setEditing(true); }} changesSent={changesSent} />;
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h2 className="section-title">{t('Review & Submit')}</h2>
        <p className="section-subtitle">
          {t('Please review your information below. You can go back to any section to make changes. When everything looks correct, submit your intake form.')}
        </p>
        {resending && (
          <p role="status" className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-sm text-gray-700">
            {t('The office already has your form. If you change an answer, use the Send my changes button at the bottom of this page so the office gets the new version.')}
          </p>
        )}
        {data.journey?.ref && (
          <p className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-sm text-gray-700">
            {t('What you told the office on the phone is already with them; it is joined with this form when you submit.')}
          </p>
        )}
      </div>

      {/* Red flag alerts */}
      {currentFlags.length > 0 && (
        <div className="mb-6 space-y-3">
          {currentFlags.filter(f => f.severity === 'urgent').map((flag) => (
            <div key={flag.id} className="p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex items-start gap-3">
                <svg className="w-6 h-6 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-red-800">{flag.label}</p>
                  <p className="text-sm text-red-700 mt-1">{flag.patientMessage}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Section summaries: one card per step this kind of visit went through */}
      <div className="space-y-4">
        <ReviewCard
          t={t}
          title="Type of Visit"
          onEdit={() => go(has('triage') ? 'triage' : has('fx-basics') ? 'fx-basics' : 'simple-basics')}
          items={[{ label: 'Visit', value: t(VISIT_LABEL[visitType] || data.demographics.visitReason) }]}
        />

        {/* Demographics */}
        <ReviewCard
          t={t}
          title="Patient Information"
          onEdit={() => go(has('demographics') ? 'demographics' : has('fx-basics') ? 'fx-basics' : 'simple-basics')}
          items={[
            ...(child ? [{ label: 'Completed by', value: byParent ? [g.name, g.relationship && t(g.relationship)].filter(Boolean).join(' · ') : t('The patient') }] : []),
            { label: 'Name', value: `${data.demographics?.firstName || ''} ${data.demographics?.lastName || ''}`.trim() },
            { label: 'DOB', value: data.demographics.dob },
            { label: 'Gender', value: data.demographics.sex },
            { label: 'Phone', value: data.demographics.phone },
          ]}
        />

        {has('simple-story') && (
          <ReviewCard
            t={t}
            title="What is bothering you"
            onEdit={() => go('simple-story')}
            items={[
              { label: 'In your words', value: data.chiefComplaint.mainReason },
              ...(data.visit?.followup?.overallChange ? [{ label: 'Compared with last visit', value: t(data.visit.followup.overallChange) }] : []),
              ...(data.simple?.regions?.length || (data.chiefComplaint.symptomRegions || []).length ? [{ label: 'Where', value: regionsLabel }] : []),
              ...(data.simple?.duration ? [{ label: 'How long', value: t(data.simple.duration) }] : []),
              ...(data.simple?.pain != null && data.simple?.pain !== '' ? [{ label: 'Pain today', value: `${data.simple.pain} / 10` }] : []),
              ...(data.simple?.trend ? [{ label: 'Direction', value: t(data.simple.trend) }] : []),
            ]}
          />
        )}

        {has('simple-questions') && (
          <ReviewCard
            t={t}
            title="A few questions"
            onEdit={() => go('simple-questions')}
            items={[
              ...(service.specialty === 'ortho'
                ? [
                  { label: 'Numbness or tingling', value: t(data.hpiData?.overall?.numbness === 'yes' ? 'Yes' : 'No') },
                  { label: 'Weakness', value: t(data.hpiData?.overall?.weakness === 'yes' ? 'Yes' : 'No') },
                  { label: 'Hot, red, swollen joint or fever', value: t(data.hpiData?.overall?.hotJoint === 'yes' ? 'Yes' : 'No') },
                  { label: 'Calf swelling or shortness of breath', value: t(data.hpiData?.overall?.dvtSymptoms === 'yes' ? 'Yes' : 'No') },
                  { label: 'Surgery on this area before', value: data.simple?.priorSurgery === 'Yes' ? data.simple?.priorSurgeryText || t('Yes') : t('No') },
                ]
                : [
                  { label: 'Numbness or tingling', value: t(data.hpiData?.overall?.numbness === 'yes' ? 'Yes' : 'No') },
                  { label: 'Weakness', value: t(data.hpiData?.overall?.weakness === 'yes' ? 'Yes' : 'No') },
                  { label: 'Trouble walking', value: t(data.hpiData?.overall?.gaitChanges === 'yes' ? 'Yes' : 'No') },
                  { label: 'Bladder or bowel trouble', value: t(data.hpiData?.overall?.bowelBladder === 'yes' ? 'Yes' : 'No') },
                  { label: 'Spine surgery before', value: data.simple?.priorSurgery === 'Yes' ? data.simple?.priorSurgeryText || t('Yes') : t('No') },
                ]),
              ...(data.visit?.workInjury && data.visit.workInjury !== 'No' ? [{ label: 'Claim', value: t(data.visit.workInjury) }] : []),
              ...((data.simple?.tried || []).length ? [{ label: 'Already tried', value: data.simple.tried.map((x) => t(x)).join(', ') }] : []),
            ]}
          />
        )}

        {has('simple-health') && (
          <ReviewCard
            t={t}
            title="Your health"
            onEdit={() => go('simple-health')}
            items={[
              { label: 'Medicines', value: data.medications?.noMedications ? t('None') : data.medications?.listPending && !(data.medications?.current || []).length ? t('Will bring the list') : (data.medications?.current || []).map((m) => m.name).join(', ') },
              { label: 'Allergies', value: data.allergies?.nkda ? t('None') : (data.allergies?.entries || []).map((a) => a.allergen).join(', ') },
              { label: 'Conditions', value: data.pastMedicalHistory?.noConditions ? t('None') : (data.pastMedicalHistory?.conditions || []).map((c) => c.name).join(', ') },
            ]}
          />
        )}

        {has('fx-health') && (
          <ReviewCard
            t={t}
            title="Health check"
            onEdit={() => go('fx-health')}
            items={[
              { label: 'Medicines', value: data.medications?.noMedications ? t('None') : data.medications?.listPending && !(data.medications?.current || []).length ? t('Will bring the list') : (data.medications?.current || []).map((m) => m.name).join(', ') },
              { label: 'Allergies', value: data.allergies?.nkda ? t('None') : (data.allergies?.entries || []).map((a) => a.allergen).join(', ') },
              { label: 'Conditions', value: data.pastMedicalHistory?.noConditions ? t('None') : (data.pastMedicalHistory?.conditions || []).map((c) => c.name).join(', ') },
              { label: 'Anesthesia problems', value: t(data.pedsOrtho?.health?.anesthesia || '') },
            ]}
          />
        )}

        {has('growth') && (
          <ReviewCard
            t={t}
            title="Growth and activities"
            onEdit={() => go('growth')}
            items={growthItems}
          />
        )}

        {has('work-injury') && (
          <ReviewCard
            t={t}
            title="Work Injury & Claim"
            onEdit={() => go('work-injury')}
            items={[
              { label: 'Claim number', value: wc.claimNumber },
              { label: 'Date of injury', value: wc.dateOfInjury },
              { label: 'Employer', value: wc.employer },
              { label: 'Working now', value: t(wc.workStatus) },
            ]}
          />
        )}

        {has('legal-injury') && (
          <ReviewCard
            t={t}
            title="The Accident & Your Claim"
            onEdit={() => go('legal-injury')}
            items={[
              { label: 'Date of injury', value: pi.dateOfInjury },
              { label: 'Type', value: t(pi.accidentType) },
              { label: 'Attorney', value: [pi.attorneyName, pi.attorneyFirm].filter(Boolean).join(', ') },
              { label: 'Claim number', value: pi.claimNumber },
            ]}
          />
        )}

        {has('interval') && (
          <ReviewCard
            t={t}
            title="Since Your Last Visit"
            onEdit={() => go('interval')}
            items={[
              { label: 'Last visit', value: t(fu.lastVisitWhen) },
              { label: 'Compared with last visit', value: t(fu.overallChange) },
              { label: 'Pain today', value: fu.painNow ? `${fu.painNow} / 10` : '' },
              { label: 'Tried since', value: (fu.treatments || []).map((x) => t(x)).join(', ') },
              { label: 'Symptom areas', value: regionsLabel },
            ]}
          />
        )}

        {has('postop') && (
          <ReviewCard
            t={t}
            title="Your Surgery & Recovery"
            onEdit={() => go('postop')}
            items={[
              ...sortOperations(po.operations || []).map((o, i, all) => ({ label: all.length > 1 ? `${t('Operation')} ${i + 1}` : 'Operation', value: describeOperation(o) })),
              { label: 'Incision', value: (po.wound || []).map((x) => t(x)).join(', ') },
              { label: 'Pain vs. before surgery', value: t(po.painVsBefore) },
              { label: 'Pain today', value: po.painNow ? `${po.painNow} / 10` : '' },
            ]}
          />
        )}

        {/* The quick questionnaire's story card already shows the main concern. */}
        {!has('simple-story') && (has('chief-complaint') || !!String(data.chiefComplaint?.mainReason || '').trim()) && (
          <ReviewCard
            t={t}
            title="Your main concern"
            onEdit={() => go(has('chief-complaint') ? 'chief-complaint' : 'triage')}
            items={[
              { label: 'Main concern', value: data.chiefComplaint.mainReason },
              ...(data.chiefComplaint.duration ? [{ label: 'Duration', value: data.chiefComplaint.duration }] : []),
              { label: 'Symptom areas', value: regionsLabel },
            ]}
          />
        )}

        {has('symptom-details') && (
          <ReviewCard
            t={t}
            title="Your symptoms and what you have tried"
            onEdit={() => go('symptom-details')}
            items={[
              { label: 'Problems described', value: String(Object.keys(data.hpiData.problems || {}).length || Object.keys(data.hpiData.symptoms || {}).length) },
            ]}
          />
        )}

        {has('clinical-photos') && (
          <ReviewCard
            t={t}
            title="Clinical photos"
            onEdit={() => go('clinical-photos')}
            items={[{ label: 'Photos', value: photos.length ? t('{n} attached').replace('{n}', String(photos.length)) : t('None added') }]}
          />
        )}

        {has('pmh') && (
          <ReviewCard
            t={t}
            title="Past Medical History"
            onEdit={() => go('pmh')}
            items={[
              { label: 'Conditions', value: (data.pastMedicalHistory.conditions || []).map(c => c.name).join(', ') || t('None listed') },
              { label: 'Implanted devices', value: (data.pastMedicalHistory.implantedDevices || []).join(', ') || t('None') },
            ]}
          />
        )}

        {has('psh') && (
          <ReviewCard
            t={t}
            title="Past Surgical History"
            onEdit={() => go('psh')}
            items={[
              { label: 'Surgeries', value: (data.pastSurgicalHistory.surgeries || []).map(s => s.type).join(', ') || t('None listed') },
            ]}
          />
        )}

        {has('medications') && (
          <ReviewCard
            t={t}
            title="Medications"
            onEdit={() => go('medications')}
            items={[
              {
                label: 'Current medications',
                value: data.medications.noMedications
                  ? t('No medications')
                  : (data.medications.current || []).map(m => m.name).join(', ') || t('None listed'),
              },
            ]}
          />
        )}

        {has('allergies') && (
          <ReviewCard
            t={t}
            title="Allergies"
            onEdit={() => go('allergies')}
            items={[
              {
                label: 'Allergies',
                value: data.allergies.nkda
                  ? t('No Known Drug Allergies (NKDA)')
                  : (data.allergies.entries || []).map(a => a.allergen).join(', ') || t('None listed'),
              },
            ]}
          />
        )}

        {has('social') && (
          <ReviewCard
            t={t}
            title="Social History"
            onEdit={() => go('social')}
            items={[
              { label: 'Nicotine', value: [data.authEvidence?.nicotineCurrent, data.authEvidence?.nicotineProduct].filter(Boolean).join(' · ') || t('Not specified') },
              { label: 'Occupation', value: data.socialHistory.occupation || t('Not specified') },
              { label: 'Work status', value: data.socialHistory.workStatus || t('Not specified') },
            ]}
          />
        )}

        {has('family') && (
          <ReviewCard
            t={t}
            title="Family History"
            onEdit={() => go('family')}
            items={[
              {
                label: 'Family history',
                value: data.familyHistory.noRelevantHistory
                  ? t('No relevant history')
                  : (data.familyHistory.entries || []).map(e => `${e.relation}: ${e.condition}`).join(', ') || t('None listed'),
              },
            ]}
          />
        )}

        {(has('ros') || has('simple-ros')) && (
          <ReviewCard
            t={t}
            title="Review of Systems"
            onEdit={() => go(has('ros') ? 'ros' : 'simple-ros')}
            items={[
              {
                label: 'Reported',
                value: (service.rosSystems?.ROS_SECTIONS || [])
                  .flatMap((sec) => sec.questions.filter((q) => data.reviewOfSystems?.[sec.id]?.[q.id] === 'yes').map((q) => t(q.label).replace(/\?$/, '')))
                  .join(', ') || t('None'),
              },
            ]}
          />
        )}

        {has('proms') && (
          <ReviewCard
            t={t}
            title="Outcome Questionnaires"
            onEdit={() => go('proms')}
            items={getPromsReviewItems(data.proms, t, service.promSummary)}
          />
        )}

        {extraCards.map((card, i) => (
          <ReviewCard
            key={`${card.step || 'extra'}-${i}`}
            t={t}
            title={steps.find((s) => s.id === card.step)?.label || 'Additional details'}
            onEdit={() => go(card.step)}
            items={card.items}
          />
        ))}
      </div>

      {/* Acknowledgments and signature: the paper packet's signature pages, online */}
      <ConsentCard t={t} lang={lang} consent={data.consent || {}} setNested={setNested} guardian={byParent ? g : null} />

      <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-xl">
        <p className="text-sm text-gray-600">
          {t('By submitting this form you confirm the acknowledgments above. Your signature, the date and time, and your answers are kept with your record.')}
          {' '}
          {t('This form gathers information only; it is not medical advice and does not replace an in-person evaluation.')}
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Submit button */}
      <div className="flex flex-col sm:flex-row items-center justify-between mt-8 pt-6 border-t border-gray-100 gap-4">
        {resending && !changed ? (
          <button onClick={() => setEditing(false)} className="btn-secondary">
            {t('Nothing to change')}
          </button>
        ) : (
          <button onClick={onBack} className="btn-secondary">
            {t('Back')}
          </button>
        )}
        <button
          onClick={resending ? handleResend : handleSubmit}
          disabled={isGenerating || (resending ? !changed : !consentOk)}
          title={resending || consentOk ? undefined : t('Check every statement and type your name to enable Submit.')}
          className="btn-teal text-lg px-10 py-4 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? (
            <>
              <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              {progress || t('Saving your answers…')}
            </>
          ) : (
            t(resending ? 'Send my changes' : 'Submit Intake Form')
          )}
        </button>
      </div>
    </div>
  );
}


/**
 * The signature pages of a paper new-patient packet, as checkboxes and a typed
 * signature. Every statement must be checked and a name typed before the form
 * can be submitted; the server checks the same thing.
 */
function ConsentCard({ t, lang, consent, setNested, guardian = null }) {
  const set = (key, value) => setNested(`consent.${key}`, value);
  return (
    <div className="card mt-6 border-teal-100">
      <h3 className="text-base font-semibold text-navy-600 mb-1">{t('Acknowledgment and signature')}</h3>
      <p className="text-sm text-gray-500 mb-4">{t('Please read and check each statement, then print your name and sign below.')}</p>
      {!CONSENT_ITEMS.every((item) => consent[item.key]) && (
        <button type="button" className="btn-secondary text-sm mb-4" onClick={() => CONSENT_ITEMS.forEach((item) => set(item.key, true))}>
          {t('I have read these and agree to all of them')}
        </button>
      )}
      <div className="space-y-3">
        {CONSENT_ITEMS.map((item) => (
          <label key={item.key} className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={!!consent[item.key]}
              onChange={(e) => set(item.key, e.target.checked)}
              className="mt-1 w-5 h-5 flex-shrink-0"
            />
            <span className="text-sm text-gray-700 leading-relaxed">
              {consentTextVia(item, lang, tx)}
              {item.link && (
                <>
                  {' '}
                  <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-teal-600 underline">
                    {t('Read the Notice of Privacy Practices (PDF)')}
                  </a>
                </>
              )}
            </span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
        <div className="md:col-span-2">
          <label className="form-label">{t('Your full name (printed) *')}</label>
          <input
            type="text"
            value={consent.signatureName || ''}
            onChange={(e) => set('signatureName', e.target.value)}
            placeholder={t('Your full name')}
            className="font-serif text-lg"
            autoComplete="name"
          />
        </div>
        <div className="md:col-span-2">
          <SignaturePad
            value={consent.signatureImage || null}
            onChange={(png) => set('signatureImage', png)}
            label={t('Sign here with your finger or mouse *')}
            clearLabel={t('Clear')}
          />
        </div>
        <div className="md:col-span-2 text-xs font-medium text-gray-500 mt-1">{t('If you are completing this for the patient')}</div>
        <div>
          <label className="form-label">{t('Your name')}</label>
          <input type="text" value={consent.representativeName || ''} onChange={(e) => set('representativeName', e.target.value)} placeholder={guardian?.name || ''} />
        </div>
        <div>
          <label className="form-label">{t('Relationship to the patient')}</label>
          <input type="text" value={consent.representativeRelationship || ''} onChange={(e) => set('representativeRelationship', e.target.value)} placeholder={guardian?.relationship ? t(guardian.relationship) : ''} />
        </div>
      </div>
    </div>
  );
}

function ReviewCard({ t, title, onEdit, items }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-navy-600">{t(title)}</h3>
        <button onClick={onEdit} className="text-sm text-teal-500 hover:text-teal-600 font-medium">
          {t('Edit')}
        </button>
      </div>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="text-xs text-gray-400 w-36 flex-shrink-0 pt-0.5">{t(item.label)}:</span>
            <span className="text-sm text-gray-700">{item.value || '—'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}


// The spine instruments keep their own one-line summaries; any other
// instrument (the joint scores) shows the headline its promSummary writes.
const PROM_NAMES = { odi: 'ODI', ndi: 'NDI', mjoa: 'mJOA', srs22r: 'SRS-22r' };

function getPromsReviewItems(proms, t = (x) => x, promSummary = null) {
  if (!proms || Object.keys(proms).length === 0) {
    return [{ label: 'Questionnaires', value: t('None applicable') }];
  }
  const heads = Object.fromEntries((promSummary?.promHeadlines?.(proms) || []).map((h) => [h.id, h]));
  return Object.entries(proms).map(([id, entry]) => {
    const name = PROM_NAMES[id] || heads[id]?.shortName || id;
    if (!PROM_NAMES[id]) {
      if (!entry.score && !heads[id]?.headline) return { label: name, value: t('Not completed') };
      return { label: name, value: heads[id]?.headline || t('Completed') };
    }
    if (!entry.score) return { label: name, value: t('Not completed') };
    if (id === 'odi' || id === 'ndi') {
      return { label: name, value: `${entry.score.percentage}% — ${entry.score.interpretation}` };
    }
    if (id === 'mjoa') {
      return { label: name, value: `${entry.score.totalScore}/18 — ${entry.score.interpretation}` };
    }
    if (id === 'srs22r') {
      return { label: name, value: entry.score.totalScore ? `${entry.score.totalScore}/5.0 mean` : t('Partial') };
    }
    return { label: name, value: t('Completed') };
  });
}


function SubmittedView({ data, onEdit, changesSent = false }) {
  const { resetIntake, setSummary, kiosk } = useIntake();
  // The Submit button is at the bottom of the review; the thank-you opens at its top.
  useScrollTopOn('submitted');
  // The clinic tablet: after two minutes on the thank-you screen the form
  // resets itself so the next patient never sees this one's answers.
  useEffect(() => {
    if (!kiosk) return undefined;
    const timer = setTimeout(() => resetIntake(), 120_000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kiosk]);
  const lang = useLang();
  const t = makeT({ ...COMMON, ...LOCAL }, lang);
  const summary = data.generatedSummary;
  const sub = data.submission;
  // Which kind of visit this was, for the closing line.
  const visitType = data.visit?.type || '';
  const simple = data.mode === 'simple';

  // The patient is not shown the office's note, so nothing here waits for it.
  // Only the prototype tier does: its clinician page reads the note from this
  // browser.
  useEffect(() => {
    if (IS_PRODUCTION_TIER || !summary?.pending || !sub?.id || !sub?.token) return undefined;
    let live = true;
    let timer = null;
    const tick = async () => {
      try {
        const st = await fetchStatus(sub.id, sub.token);
        if (!live) return;
        if (st.note) {
          setSummary({ ...summary, narrative: st.note.narrative, generatedAt: st.note.generatedAt, pending: false });
          return;
        }
        timer = setTimeout(tick, 5000);
      } catch {
        if (live) timer = setTimeout(tick, 8000);
      }
    };
    tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub?.id, summary?.pending]);

  const handleReset = () => {
    if (confirm(t('This will clear all data and start a new patient intake form. Are you sure?'))) {
      resetIntake();
    }
  };

  return (
    <div className="animate-fade-in max-w-3xl mx-auto text-center">
      <div className="mb-8">
        <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="font-serif text-[1.9rem] md:text-[2.3rem] font-semibold text-navy-600 mb-3 leading-tight">{t(simple ? 'Your intake is complete.' : 'Thank you so much for completing this.')}</h2>
        <p className="text-base md:text-lg text-gray-500 max-w-md mx-auto">
          {t(simple ? 'Thank you for taking the time to fill it out. The office has it, and there is nothing more for you to do right now.' : 'We know it took real time and care. Everything you shared is saved, and you are all set for now.')}
        </p>
        <p className="text-base md:text-lg text-navy-600 font-medium max-w-md mx-auto mt-3">
          {visitType && visitType !== 'new' ? t('We look forward to seeing you at your upcoming visit.') : t('Our office will contact you within two business days to schedule your consultation.')}
        </p>
        {data.submittedAt && (
          <p className="text-xs text-gray-400 mt-3">
            {new Date(data.submittedAt).toLocaleString()}
          </p>
        )}
        {changesSent && (
          <p role="status" className="mt-3 text-sm font-medium text-green-700">{t('Your changes were sent to the office.')}</p>
        )}
      </div>

      {/* Patient education chosen for what they told us, in their language. */}
      <EducationOffer submission={sub} />

      {/* Optional: tell the doctor more in their own words, on a call with a code. */}
      <ElaborateOffer submission={sub} />

      {/* Red flags summary for patient */}
      {(summary.redFlags || []).filter(f => f.severity === 'urgent').length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl mb-6 text-left">
          <p className="text-sm font-medium text-amber-800 mb-2">{t('Important Reminders')}</p>
          {summary.redFlags.filter(f => f.severity === 'urgent').map((flag) => (
            <p key={flag.id} className="text-sm text-amber-700 mt-1">{flag.patientMessage}</p>
          ))}
        </div>
      )}

      {/* The same ending for the comprehensive and the quick questionnaire: no
          copy of the office's note. The review page before Submit is where the
          patient reads their own answers; this line takes them back to it. */}
      <p className="text-sm text-gray-500 mb-6">
        {t('Need to change something?')}{' '}
        <button type="button" onClick={onEdit} className="font-semibold text-teal-600 underline hover:text-teal-700">
          {t('Go back and edit your answers')}
        </button>
      </p>

      <div className="flex justify-center gap-4 flex-wrap">
        {!IS_PRODUCTION_TIER && (
        <a
          href="/clinician"
          target="_blank"
          className="btn-primary flex items-center gap-2"
        >
          {t('Open Clinician Dashboard')}
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
        )}
        <button
          onClick={handleReset}
          className="text-sm text-gray-400 hover:text-gray-600 flex items-center gap-2 py-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {t('Start a new form')}
        </button>
      </div>

      {!IS_PRODUCTION_TIER && (
        <p className="text-xs text-gray-400 mt-8">
          {t('The clinician dashboard provides a full structured summary for your care team.')}
        </p>
      )}
    </div>
  );
}
