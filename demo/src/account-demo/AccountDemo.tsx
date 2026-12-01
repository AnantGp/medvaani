import { useState } from 'react'
import { ArrowLeft, LockKeyhole, RotateCcw } from 'lucide-react'
import type { Act } from '../kit/act'
import { Field } from '../kit/controls/Field'
import { States } from '../kit/motion/States'
import { Check } from '../kit/parts/Check'
import { Stage } from '../kit/stage'
import { Text, Window } from '../kit/window'
import { copy, type Language } from '../account-copy'
import './scene.css'

const captions = {
  en: ['Watch the signup demo', 'Account walkthrough', 'Sample data only. The demo never creates an account.', 'Back to sign in', 'Replay', 'Enter the full email address.', 'Account created'],
  hi: ['खाता बनाने का डेमो देखें', 'खाता बनाने का तरीका', 'यह डेमो केवल नमूना डेटा इस्तेमाल करता है और खाता नहीं बनाता।', 'साइन इन पर वापस जाएँ', 'फिर चलाएँ', 'पूरा ईमेल पता डालें।', 'खाता बन गया'],
  es: ['Ver demostración del registro', 'Cómo crear una cuenta', 'Esta demostración usa datos de ejemplo y no crea ninguna cuenta.', 'Volver a iniciar sesión', 'Repetir', 'Introduce el correo completo.', 'Cuenta creada'],
  zh: ['观看注册演示', '账户注册演示', '演示仅使用示例数据，不会创建任何账户。', '返回登录', '重播', '请输入完整的电子邮箱地址。', '账户已创建'],
} satisfies Record<Language, string[]>

export function demoLabel(language: Language) { return captions[language][0] }

type Scene = {
  email: string; focus: 'email' | 'password' | 'none'; status: 'idle' | 'error'
  password: string; phase: 'idle' | 'working' | 'done'
}

const email = 'maya@example.com'
const initial: Scene = { email: '', focus: 'none', status: 'idle', password: '', phase: 'idle' }
const poster: Scene = { email, focus: 'none', status: 'idle', password: 'demopassword', phase: 'done' }

async function signUp(a: Act<Scene>) {
  await a.wait(650)
  await a.click('email-field')
  a.put({ focus: 'email' })
  await a.type('email', 'maya@example', { interval: 78 })
  await a.wait(450)
  a.mark('check-email')
  a.put({ status: 'error' })
  await a.wait(1430)
  a.mark('fix-email')
  for (const tail of ['.', '.c', '.co', '.com']) {
    a.put({ email: 'maya@example' + tail })
    await a.wait(145)
  }
  a.put({ status: 'idle' })
  await a.wait(570)
  await a.click('password-field')
  a.put({ focus: 'password' })
  await a.type('password', 'demopassword', { interval: 76 })
  await a.wait(440)
  a.mark('submit')
  await a.click('signup')
  a.put({ focus: 'none', phase: 'working' })
  await a.wait(950)
  a.mark('account-created')
  a.put({ phase: 'done' })
  await a.wait(2500)
}

export function AccountDemo({ language, logo }: { language: Language; logo: string }) {
  const [, heading, note, back, replay, invalidEmail, done] = captions[language]
  const t = copy[language]
  const [play, setPlay] = useState(0)
  return <main className="account-show">
    <a className="back-link" href={`/account?lang=${language}&from=app`}><ArrowLeft aria-hidden size={18} />{back}</a>
    <div className="account-show-heading">
      <div>
        <h1>{heading}</h1>
        <p>{note}</p>
      </div>
      <button className="quiet-button" type="button" onClick={() => setPlay(play + 1)}><RotateCcw aria-hidden size={17} />{replay}</button>
    </div>
    <div aria-hidden="true">
      <Stage key={play} width={720} height={405} compact={{ below: 660, width: 358, height: 397 }}
        initial={initial} poster={poster} script={signUp} play="once"
        cursor={{ at: { wide: { x: 650, y: 360 }, compact: { x: 320, y: 360 } }, ripple: true }}
        className="fe mv-signup-demo" accent="#00535a" tokens={{
          '--ss-control': '38px', '--ss-success': '#006a5e', '--ss-well': '#fbfaf5',
          '--ss-ink-4': '#819799', '--ss-text-strong': '#142f32',
        }}>
        {(state, _rect, layout) => {
          const scene = (
            <div className="fe-card">
              {layout === 'wide' && <div className="fe-brand">
                <img src={logo} width={154} height={154} alt="" />
              </div>}
              <div className="fe-form">
                <Text className="fe-title">{t.create}</Text>
                <div className="fe-group">
                  <Field label={t.email} value={state.email} focused={state.focus === 'email'}
                    status={state.status === 'error' ? 'error' : undefined}
                    box={{ 'data-target': 'email-field' }} />
                  <div className="fe-lane">
                    <States value={state.status === 'error' ? 'error' : 'empty'} align="start"
                      states={{ empty: <span />, error: <Text className="fe-msg--error">{invalidEmail}</Text> }} />
                  </div>
                </div>
                <div className="fe-group">
                  <Field label={t.password} value={state.password} focused={state.focus === 'password'} password
                    box={{ 'data-target': 'password-field' }} />
                  <Text className="fe-msg">{t.hint}</Text>
                </div>
                <span className="fe-button" data-target="signup" data-cursor="pointer" data-done={state.phase === 'done' || undefined}>
                  <span className="fe-layer" data-on={state.phase === 'idle' || undefined}>{t.create}</span>
                  <span className="fe-layer" data-on={state.phase !== 'idle' || undefined}>
                    <Check on={state.phase === 'done'} pending={state.phase === 'working'} size={14} />
                    <span className="fe-labels">
                      <span className="fe-label" data-on={state.phase === 'working' || undefined}>{t.working}</span>
                      <span className="fe-label" data-on={state.phase === 'done' || undefined}>{done}</span>
                    </span>
                  </span>
                </span>
              </div>
            </div>
          )
          return layout === 'wide'
            ? <Window title="MedVaani" lights="grey" className="fe-win" toolbar={<LockKeyhole size={14} aria-hidden />}>
                {scene}
              </Window>
            : <div className="fe-compact-page">
                <div className="fe-mobile-brand"><LockKeyhole aria-hidden size={14} />MedVaani</div>
                {scene}
              </div>
        }}
      </Stage>
    </div>
  </main>
}
