import {makeFactoryImpact} from './factory-impact.js';

// Build the sound buffers once, so each hit can start immediately.
const TAU = 2 * Math.PI;
const joinTone = 880;

function instrument(ctx, length, seed, paint, amplitude = .9) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1,Math.ceil(length * rate),rate);
  const data = buffer.getChannelData(0);

  function voice(start, decay, fill, level, attack = .00055) {
    const offset = Math.round(start * rate);
    const end = Math.min(data.length - offset, Math.ceil(decay * 8 * rate));
    for (let i = 0; i < end; i++) {
      const t = i / rate;
      data[i + offset] += level * Math.min(1,t / attack) * Math.exp(-t / decay) * fill(t);
    }
  }
  function ring(start,hz,decay,level) {
    voice(start,decay,t => Math.sin(TAU * hz * t),level);
  }
  function glide(start,high,low,sweep,decay,level) {
    voice(start,decay,t => Math.sin(TAU * (low * t + (high - low) * sweep * (1 - Math.exp(-t / sweep)))),level);
  }
  function grit(start,low,high,decay,level,attack) {
    let a = 0, b = 0;
    const slow = 1 - Math.exp(-TAU * low / rate), fast = 1 - Math.exp(-TAU * high / rate);
    voice(start,decay,() => {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      a += slow * (white - a);
      b += fast * (white - b);
      return b - a;
    },level,attack);
  }

  paint({voice,ring,glide,grit});
  let peak = .001;
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.tanh(data[i] * 1.30);
    peak = Math.max(peak,Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) {
    const feather = Math.min(1,(data.length - i - 1) / 64);
    data[i] *= amplitude / peak * feather;
  }
  return buffer;
}

function widenTone(ctx,mono) {
  const dry = mono.getChannelData(0);
  const stereo = ctx.createBuffer(2,dry.length,ctx.sampleRate);
  const left = stereo.getChannelData(0);
  const right = stereo.getChannelData(1);
  const near = Math.round(ctx.sampleRate*.013);
  const far = Math.round(ctx.sampleRate*.028);
  for (let i=0;i<dry.length;i++) {
    const center = dry[i]*.84;
    const side = ((dry[i-near] ?? 0)-(dry[i-far] ?? 0))*.29;
    const edge = Math.min(1,(dry.length-i-1)/64);
    left[i] = (center+side)*edge;
    right[i] = (center-side)*edge;
  }
  return stereo;
}

export function makeKit(ctx) {
  return {
    factoryImpact:makeFactoryImpact(ctx),
    // A plucked pickup with a short breath at release, phrased inside the song.
    toss:instrument(ctx,.081,23,({ring,grit}) => {
      grit(0,1850,9400,.009,1.47,.00026);
      ring(0,joinTone,.017,.84);
      ring(0,joinTone*2,.009,.32);
      grit(.003,710,4780,.008,.47,.0011);
    }),
    mouseSniff:instrument(ctx,.166,153,({glide,grit}) => {
      grit(0,390,2850,.018,1.34,.007);
      glide(0,396,274,.017,.018,.32);
      grit(.068,480,3050,.022,1.06,.006);
      glide(.068,423,286,.013,.016,.24);
    },.68),
    stick:instrument(ctx,.061,61,({ring,grit}) => {
      ring(0,844,.010,.70);
      ring(0,1772,.007,.35);
      grit(0,850,6400,.0024,1.1);
    }),
    softPulse:instrument(ctx,.12,14,({ring,grit}) => {
      ring(0,168,.033,1.37);
      ring(0,341,.022,.64);
      ring(0,782,.016,.30);
      grit(0,430,3050,.009,.53,.00062);
    },.83),
    kick:instrument(ctx,.126,99,({glide,grit}) => {
      glide(0,192,66,.011,.032,1.34);
      glide(0,294,120,.008,.022,.51);
      grit(0,770,5100,.0039,.94,.00035);
    }),
    piston:instrument(ctx,.16,188,({glide,ring,grit}) => {
      glide(0,167,57,.015,.041,1.67);
      ring(0,147,.030,.51);
      ring(0,354,.012,.34);
      grit(0,520,5200,.0054,1.01,.00025);
    }),
    snap:instrument(ctx,.102,117,({ring,grit}) => {
      grit(0,730,8100,.011,1.51,.00024);
      ring(0,233,.024,.72);
      ring(0,435,.020,.32);
      grit(.008,1650,7800,.012,.59,.003);
    }),
    clank:instrument(ctx,.153,57,({ring,grit}) => {
      ring(0,233,.025,1.19);
      ring(0,705,.019,.33);
      ring(0,1513,.023,.24);
      grit(0,930,8600,.010,1.11,.00023);
      grit(.018,540,5400,.021,.51,.0027);
    }),
    rim:instrument(ctx,.067,121,({ring,grit}) => {
      ring(0,1298,.013,.70);
      ring(0,2281,.008,.26);
      grit(0,1350,6500,.004,.83,.00032);
    }),
    hat:instrument(ctx,.055,145,({grit,ring}) => {
      grit(0,3900,12000,.007,1.36);
      ring(0,6100,.004,.15);
    }),
    openHat:instrument(ctx,.108,153,({grit,ring}) => {
      grit(0,4300,12750,.023,1.04);
      ring(0,7011,.012,.17);
      ring(0,4821,.018,.12);
    }),
    bass:instrument(ctx,.31,138,({voice,grit}) => {
      // A2, with a clipped pluck above the fundamental for small speakers.
      const wave = harmonic => t => Math.sin(TAU*110*harmonic*t);
      voice(0,.082,wave(1),1.2,.0016);
      voice(0,.053,wave(2),.58,.0011);
      voice(0,.026,wave(3),.51,.0009);
      voice(0,.012,wave(5),.32,.0007);
      grit(0,580,3100,.0038,.42,.0006);
    }),
    subBass:instrument(ctx,.61,159,({voice}) => {
      voice(0,.191,t => {
        const phase = TAU * 55 * t;
        return Math.sin(phase) + .34*Math.sin(2*phase) + .20*Math.sin(3*phase) + .10*Math.sin(5*phase);
      },1.44,.0045);
    }),
    stab:instrument(ctx,.188,72,({voice,ring,grit}) => {
      const hz = 440;
      voice(0,.045,t=>Math.sin(TAU*hz*t+.75*Math.exp(-t/.018)*Math.sin(TAU*2*hz*t)),.89,.0035);
      ring(0,hz*2.005,.034,.35);
      ring(0,hz*3,.014,.24);
      grit(0,900,5400,.004,.31,.0008);
    }),
    lead:instrument(ctx,.18,84,({voice,ring,grit}) => {
      const hz = 880;
      voice(0,.045,t => {
        const phase = TAU * hz * t;
        return Math.sin(phase + .47*Math.exp(-t/.019)*Math.sin(phase*2)) + .15*Math.sin(phase*3);
      },1.21,.0012);
      ring(0,hz*.5,.031,.20);
      ring(0,hz*2,.020,.19);
      grit(0,1750,7500,.0038,.27,.0005);
    },.88),
    chainBrass:instrument(ctx,.34,189,({voice,ring,grit}) => {
      const hz = 440;
      voice(0,.104,t => {
        const phase = TAU * hz * t;
        const edge = .38+.49*Math.exp(-t/.066);
        return Math.sin(phase)+edge*(.73*Math.sin(2*phase)+.47*Math.sin(3*phase)
          +.28*Math.sin(4*phase)+.15*Math.sin(5*phase));
      },1.16,.006);
      ring(.005,hz*1.007,.084,.27);
      ring(0,hz*6,.024,.12);
      grit(0,1700,8100,.006,.22,.0016);
    },.85),
    iron:instrument(ctx,.285,69,({voice,ring,grit}) => {
      const hz = 587.3295;
      voice(0,.081,t => {
        const phase = TAU * hz * t;
        return Math.sin(phase + 1.42*Math.exp(-t/.024)*Math.sin(phase*2.71));
      },1.10,.0011);
      ring(0,hz*.5,.035,.40);
      ring(0,hz*2.01,.045,.31);
      ring(0,hz*3.67,.017,.33);
      grit(0,820,9200,.0054,.43,.00034);
    }),
    satieKeys:instrument(ctx,.99,40,({voice,ring,grit}) => {
      const hz = 523.2511;
      voice(0,.156,t => {
        const phase = TAU * hz * t;
        return Math.sin(phase + .81*Math.exp(-t/.035)*Math.sin(2*phase)) + .16*Math.sin(2.008*phase);
      },1.15,.004);
      ring(0,hz*.5,.16,.16);
      ring(.007,hz*1.002,.29,.23);
      grit(0,1350,5400,.007,.20,.0007);
    },.81),
    thresholdBass:instrument(ctx,.83,147,({voice}) => {
      voice(0,.39,t => {
        const phase = TAU*73.4162*t;
        return Math.sin(phase) + .32*Math.sin(2*phase) + .13*Math.sin(3*phase);
      },1.20,.031);
    },.84),
    thresholdTone:widenTone(ctx,instrument(ctx,2.12,97,({voice}) => {
      voice(0,.70,t => {
        const phase = TAU*293.6648*t + .12*Math.sin(TAU*1.9*t);
        return Math.sin(phase) + .31*Math.sin(2*phase) + .14*Math.sin(3*phase);
      },1.09,.012);
    },.81)),
    thresholdAir:widenTone(ctx,instrument(ctx,2.12,129,({voice}) => {
      voice(0,.65,t => {
        const phase = TAU*293.6648*t + .12*Math.sin(TAU*1.9*t);
        return .57*Math.sin(3*phase) + .33*Math.sin(5*phase) + .16*Math.sin(7*phase);
      },1.02,.013);
    },.73)),
    loose:instrument(ctx,.034,177,({grit}) => {
      grit(0,1040,3400,.0044,1,.00064);
    },.22)
  };
}
