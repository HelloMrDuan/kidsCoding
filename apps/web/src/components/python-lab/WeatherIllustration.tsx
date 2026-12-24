type WeatherIllustrationProps = {
  outfit?: 'coat' | 'regular' | 'jacket' | 'shirt'
  temperature?: number
  className?: string
}

const skies = {
  cool: { sky: '#c9e0f5', horizon: '#e8f3fb', hill: '#abcfc4', lawn: '#c3ded0', shade: '#afd0bf', label: '多云' },
  mild: { sky: '#c9e9ff', horizon: '#edfbff', hill: '#b0d9ba', lawn: '#d1e9b5', shade: '#bbdba1', label: '晴间多云' },
  warm: { sky: '#b9e8fb', horizon: '#ebf9f6', hill: '#b7dcad', lawn: '#dcecb2', shade: '#c8dfa0', label: '阳光明亮' },
}

const clothes = {
  coat: { body: '#5379da', trim: '#365cae', seam: '#c9d9fc', label: '厚外套' },
  regular: { body: '#af6950', trim: '#854731', seam: '#f6d8c5', label: '普通外套' },
  jacket: { body: '#51b89f', trim: '#337d71', seam: '#d7f5e9', label: '薄外套' },
  shirt: { body: '#f5bd58', trim: '#9b652d', seam: '#fff0bb', label: '短袖' },
  neutral: { body: '#f2f6fc', trim: '#62768f', seam: '#d0dcea', label: '' },
}

const longSleeves = 'M201 133Q209 128 218 130H222Q233 128 240 134Q250 143 256 160L244 166L237 153L240 182Q220 188 200 182L203 153L196 166L184 160Q191 141 201 133Z'
const shortSleeves = 'M201 133Q209 129 218 130H222Q232 129 240 133Q247 139 251 147L242 153L237 148L240 182Q220 188 200 182L203 148L198 153L189 147Q193 139 201 133Z'

/** Original outfit scene shared by the course detail and Python stage. */
export function WeatherIllustration({ outfit, temperature, className }: WeatherIllustrationProps) {
  const weather = temperature !== undefined && temperature < 10
    ? 'cool'
    : temperature !== undefined && temperature >= 25 ? 'warm' : 'mild'
  const sky = skies[weather]
  const clothing = clothes[outfit ?? 'neutral']
  const shortSleeve = outfit === 'shirt' || outfit === undefined

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 440 256"
      width="440"
      height="256"
      className={className}
      role="img"
      aria-label={`小朋友站在公园的小路上，天空${sky.label}${clothing.label ? `，穿着${clothing.label}` : ''}`}
    >
      <path fill={sky.sky} d="M0 0H440V256H0Z" />
      <path fill={sky.horizon} d="M0 85Q94 105 210 85T440 85V175H0Z" />
      {weather !== 'cool' && (
        <g stroke="#efb948" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="355" cy="54" r="21" fill="#ffdf82" stroke="none" />
          <path d="M355 24V17M355 91V84M325 54H318M392 54H385M334 33L329 28M381 80L376 75M376 33L381 28M329 80L334 75" />
        </g>
      )}
      <g fill={weather === 'cool' ? '#f4f9ff' : '#fff'}>
        <path d="M38 67Q38 59 47 59Q51 46 64 48Q75 48 81 58Q96 56 98 67Z" />
        <path d="M278 61Q279 55 287 55Q292 43 304 45Q316 45 321 55Q331 55 334 61Z" opacity=".86" />
        {weather === 'cool' && <path d="M343 77Q344 69 354 69Q360 56 373 57Q386 57 392 69Q404 69 407 77Z" />}
      </g>
      {weather === 'cool' && (
        <path d="M101 84H132Q139 84 139 78M116 94H149M356 96H385Q391 96 391 91" stroke="#9ebfe2" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      )}
      <path d="M0 145Q55 108 114 129T230 140Q302 111 349 134Q393 151 440 120V185H0Z" fill={sky.hill} />
      <path d="M0 164Q72 139 136 151T239 162Q300 141 347 156T440 149V256H0Z" fill={sky.lawn} />
      <path d="M0 210Q79 187 143 206L153 256H0ZM295 219Q363 197 440 220V256H305Z" fill={sky.shade} />

      <g strokeLinejoin="round">
        <path d="M127 175H59V135L94 109L127 134Z" fill="#fcf2dd" stroke="#a98f78" strokeWidth="2" />
        <path d="M53 137L93 105Q94 104 96 105L133 135L127 140L94 114L58 143Z" fill="#d8886e" stroke="#985d53" strokeWidth="2" />
        <path d="M101 175V151Q101 147 105 147H115Q119 147 119 151V175Z" fill="#e7bb84" stroke="#a98f78" strokeWidth="2" />
        <rect x="69" y="142" width="20" height="19" rx="2" fill="#c1e0f1" stroke="#a98f78" strokeWidth="2" />
        <path d="M79 143V160M70 151H88" stroke="#f8f5e9" strokeWidth="2" />
        <path d="M106 161H108" stroke="#985d53" strokeWidth="2" strokeLinecap="round" />
      </g>

      <g>
        <path d="M352 176L354 131H363L364 176Z" fill="#9d7762" />
        <path d="M358 157L346 144M359 151L370 140" stroke="#9d7762" strokeWidth="3" strokeLinecap="round" />
        <path d="M336 142Q325 141 327 131Q327 122 338 119Q339 107 354 104Q368 101 376 113Q389 112 391 125Q395 138 382 144Q368 150 355 142Q345 147 336 142Z" fill="#7fb486" />
        <path d="M333 132Q329 123 339 119Q339 107 354 104Q367 101 376 114Q383 113 388 119Q377 119 373 125Q364 134 351 127Q342 131 333 132Z" fill="#9cc893" />
        <path d="M340 173H377" stroke="#87b193" strokeWidth="2" strokeLinecap="round" />
      </g>

      <path d="M179 191Q222 179 311 184Q265 187 255 197Q249 204 264 217L318 256H123Q144 236 174 220Q197 207 179 191Z" fill="#efe5cd" />
      <path d="M143 245Q168 228 191 216M276 231L298 247" fill="none" stroke="#dac9aa" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 192H36M44 207H50M314 191H321M389 197H405M349 216H359M75 229H94" fill="none" stroke="#92b89a" strokeWidth="2" strokeLinecap="round" />
      <g fill="#fff5d7">
        <circle cx="62" cy="214" r="2.5" /><circle cx="74" cy="218" r="2.5" />
        <circle cx="334" cy="228" r="3" /><circle cx="350" cy="231" r="2.5" />
      </g>

      <g strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="220" cy="224" rx="45" ry="7" fill="#7f8b81" opacity=".22" />
        <path d="M201 176H239L239 192L234 211H223L220 193L216 211H205L201 191Z" fill="#566f96" stroke="#344967" strokeWidth="2.4" />
        <path d="M204 211Q210 208 216 211L218 219Q218 223 213 223H196Q192 223 193 219Q194 214 204 211ZM224 211Q229 209 235 211Q245 214 246 219Q247 223 242 223H226Q221 223 222 219Z" fill="#f9fcff" stroke="#344967" strokeWidth="2.4" />
        <path d="M196 218H206M233 218H243" stroke="#a9b8d0" strokeWidth="1.7" />
        <path
          d={shortSleeve ? 'M190 146L182 162Q179 171 184 173Q189 176 194 168L204 151M250 146L258 162Q261 171 256 173Q251 176 246 168L236 151' : 'M186 157L181 165Q178 172 183 175Q188 179 193 172L199 161M254 157L259 165Q262 172 257 175Q252 179 247 172L241 161'}
          fill="#ffcfaa" stroke="#995e55" strokeWidth="2.2"
        />
        <path d={shortSleeve ? shortSleeves : longSleeves} fill={clothing.body} stroke={clothing.trim} strokeWidth="2.5" />
        {outfit === 'coat' && <path d="M195 147L209 149M231 149L245 147M201 158H239M200 170H240M220 143V183" stroke={clothing.seam} strokeWidth="1.9" fill="none" />}
        {outfit === 'regular' && <path d="M208 135L220 143L232 135M220 143V184M203 173H211M229 173H237" stroke={clothing.seam} strokeWidth="2.2" fill="none" />}
        {outfit === 'jacket' && <path d="M220 140V183M205 170L212 164M235 170L228 164" stroke={clothing.seam} strokeWidth="2" fill="none" />}
        {outfit === 'shirt' && (
          <g fill="none" stroke={clothing.seam} strokeWidth="1.7">
            <circle cx="220" cy="158" r="5" />
            <path d="M220 149V147M220 169V167M211 158H209M231 158H229" />
          </g>
        )}
        <path d="M214 119H226L228 133Q220 140 212 133Z" fill="#f7be9d" stroke="#995e55" strokeWidth="2" />
        <path d="M193 97Q187 94 185 100Q182 109 192 112M247 97Q253 94 255 100Q258 109 248 112" fill="#ffc9a3" stroke="#995e55" strokeWidth="2.4" />
        <path d="M191 87Q197 69 220 70Q244 70 249 89L247 108Q245 128 220 130Q196 128 193 110Z" fill="#ffcfaa" stroke="#995e55" strokeWidth="2.4" />
        <path d="M192 106Q187 97 188 87Q186 72 201 66Q211 58 222 61L220 65Q236 59 245 69Q256 79 250 100L248 105L245 88Q232 91 222 80Q211 92 196 91Z" fill="#39475c" stroke="#28354b" strokeWidth="2.4" />
        <path d="M194 84Q198 73 211 70M228 70Q239 68 244 77" fill="none" stroke="#5d6b80" strokeWidth="2" />
        <path d="M201 97Q205 94 209 96M230 96Q234 94 238 97" fill="none" stroke="#5b4242" strokeWidth="1.7" />
        <ellipse cx="205" cy="103" rx="2.4" ry="3.5" fill="#29344a" />
        <ellipse cx="235" cy="103" rx="2.4" ry="3.5" fill="#29344a" />
        <ellipse cx="200" cy="113" rx="4.3" ry="2.2" fill="#f0a491" />
        <ellipse cx="240" cy="113" rx="4.3" ry="2.2" fill="#f0a491" />
        <path d="M215 113Q220 120 226 112" fill="none" stroke="#8e514e" strokeWidth="2.1" />
      </g>
    </svg>
  )
}
