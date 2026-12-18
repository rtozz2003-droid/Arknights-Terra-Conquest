import {Part,sides,black,steel,bone,pi,orange} from './mesh.js'
import {crawler} from './vessels.js'

const yellow=0xfcb93e, grey=0xbac5cf, violet=0xb05ed1
export function works(root,id,{dark,light,flag}) {
  const b=new Part(root)
  const m=new Part(root)
  if (id!=='roller') {
    b.stack(0,.01,0,[[0,1,1],[.135,1,1],[.169,.898,.898],[.244,.839,.839]],
      [black,flag,steel],.182)
    b.box(0,.262,0,.847,.057,.847,dark,.16)
    for (const s of sides) {
      b.box(.501,.079,.195*s,.023,.054,.168,light)
      b.box(0,.079,.501*s,.472,.054,.019,flag)
    }
  }
  switch(id) {
    case 'mine':
      for (const s of sides) {
        b.box(-.167,.436,.273*s,.449,.336,.174,steel,.032)
        b.box(-.171,.555,.273*s,.453,.072,.18,yellow)
        b.box(-.19,.644,.273*s,.387,.1,.165,dark)
        b.rod([-.296,.643,.24*s],[.024,1.139,.16*s],.06,yellow,.06,5)
        b.rod([.286,.279,.307*s],[.11,1.135,.162*s],.058,grey,.039)
        for(let i=0;i<3;i++) b.box(-.28+.103*i,.434,.36*s,.046,.12,.03,black)
      }
      b.box(.091,1.154,0,.32,.178,.461,orange,.041)
      b.box(.255,1.152,0,.016,.051,.278,light)
      b.box(.074,1.259,0,.165,.064,.277,black)
      m.disc(0,.12,0,.088,.36,steel)
      for(let k=0;k<4;k++) m.round(0,0,0,[[k*.085-.359,.073+k*.022],[k*.085-.28,.119+k*.025]],k%2?grey:yellow,7)
      m.finish('drill',.1,.723,0)
      break
    case 'factory':
      b.box(0,.524,0,.777,.537,.733,grey,.046)
      b.box(.39,.501,0,.054,.426,.531,black,.022)
      for(let k=0;k<5;k++) b.box(.419,.694-k*.066,0,.023,.052,.424,steel)
      b.box(.426,.7,0,.03,.03,.335,light)
      b.stack(-.017,.784,0,[[0,.849,.776],[.119,.759,.709]],flag)
      b.box(.154,.912,0,.264,.08,.553,dark,.034)
      for(let i=0;i<4;i++) b.box(.15,.957,-.166+.113*i,.176,.014,.06,grey)
      for(const s of sides) {
        b.round(-.174,.892,.161*s,[[0,.145],[.19,.121],[.245,.123],[.32,.113]],
          [dark,orange,grey],8)
        b.disc(-.174,1.217,.161*s,.082,.019,black)
        b.box(-.003,.507,.368*s,.672,.345,.053,steel)
        for(let k=0;k<4;k++) b.box(-.243+.152*k,.506,.401*s,.072,.278,.034,k<1?yellow:dark)
      }
      break
    case 'turret':
      b.round(0,.274,0,[[0,.422],[.164,.316],[.232,.304],[.351,.222]], [grey,flag,dark])
      b.disc(0,.633,0,.301,.091,steel)
      b.disc(0,.698,0,.31,.046,light)
      m.box(-.079,0,0,.54,.343,.594,grey,.081)
      m.box(.139,.022,0,.295,.254,.473,dark,.026)
      m.box(-.091,.19,0,.31,.083,.395,flag,.03)
      for(const s of sides) {
        m.box(.325,.026,.154*s,.545,.146,.153,steel,.028)
        m.box(.422,.106,.154*s,.267,.035,.07,light)
        m.box(.586,.024,.154*s,.053,.164,.158,black)
        m.box(.616,.024,.154*s,.012,.061,.062,light)
        m.box(-.032,-.01,.309*s,.301,.148,.046,black)
        m.box(.017,-.01,.334*s,.124,.058,.021,light)
      }
      m.finish('scan',0,.911,0)
      break
    case 'mortar':
      b.disc(0,.333,0,.41,.11,flag)
      for(const s of sides) {
        b.stack(-.068,.357,.27*s,[[0,.596,.19],[.29,.339,.157]],steel)
        b.rod([-.082,.535,.318*s],[-.082,.535,.42*s],.115,yellow)
      }
      b.frame(-.053,.546,0,0,0,-.72,()=>{
        b.round(0,0,0,[[-.229,.177],[-.021,.254],[.186,.217],[.243,.222],[.535,.201],
          [.557,.248],[.73,.24],[.764,.22]], [dark,grey,flag,dark,yellow,steel,orange])
        b.disc(0,.769,0,.154,.021,black)
        b.disc(0,.782,0,.067,.032,light)
        b.box(0,.341,.202,.053,.245,.02,light)
      })
      break
    case 'roller':
      for(const s of sides) {
        crawler(b,-.084,.363*s,.984,.313,orange)
        b.box(-.075,.319,.349*s,1.077,.19,.341,dark,.042)
        b.box(-.137,.432,.361*s,.849,.076,.236,flag,.019)
        b.rod([-.337,.466,.276*s],[-.481,.899,.309*s],.077,steel,.061)
      }
      b.box(0,.413,0,.738,.401,.442,grey,.064)
      b.stack(-.144,.601,0,[[0,.51,.459],[.155,.441,.397],[.222,.45,.393]], [dark,orange])
      b.box(.094,.712,0,.02,.068,.292,light)
      b.frame(.495,.309,0,0,0,-.21,()=>{
        b.box(0,0,0,.201,.489,1.166,steel,.059)
        b.box(.046,.224,0,.164,.092,1.126,yellow)
        for(let i=0;i<7;i++) b.frame(.097,0,-.449+.15*i,-.28,0,0,()=>{
          b.box(0,0,0,.044,.326,.082,i%2?black:yellow)
        })
      })
      break
    case 'charger':
      b.round(0,.291,0,[[0,.404],[.127,.31],[.22,.302]], [steel,flag])
      b.disc(0,.551,0,.367,.1,black)
      b.disc(0,.618,0,.313,.054,light)
      for(let i=0;i<4;i++) b.frame(0,0,0,0,i*pi/2,0,()=>{
        b.stack(.321,.447,0,[[0,.171,.118],[.25,.118,.143,.065],[.357,.093,.133,.031],
          [.579,.066,.093,-.038]], [grey,yellow,steel])
      })
      m.round(0,0,0,[[-.314,.007],[-.049,.198],[.043,.198],[.322,.005]], ['+#44aeff',light,'+#aafefa'],5)
      m.finish('crystal',0,.984,0)
      break
    case 'furnace':
      b.round(0,.255,0,[[0,.421],[.224,.443],[.292,.445],[.511,.338],[.642,.313],[.686,.38],[.801,.375]],
        [steel,orange,black,dark,yellow,steel],10)
      b.disc(0,1.061,0,.294,.027,black,10)
      m.gem(0,0,0,.465,.263,.473,'+#ff6315')
      m.finish('ember',0,1.073,0)
      for(let k=0;k<8;k++) b.frame(0,0,0,0,k*pi/4,0,()=>{
        b.stack(.396,.273,0,[[0,.164,.131],[.278,.144,.129],[.647,.101,.117,-.082]],
          [dark,steel])
        b.box(.482,.442,0,.013,.106,.068,light)
        b.frame(.353,.662,.129,0,0,.445,()=>b.box(0,0,0,.022,.169,.065,'+#ff6c10'))
      })
      break
    case 'jammer':
      b.stack(0,.275,0,[[0,.671,.644],[.244,.526,.54],[.332,.54,.55],[.406,.445,.451]],
        [steel,violet,grey],.106)
      b.disc(0,.761,0,.195,.176,dark)
      b.disc(0,.816,0,.206,.044,light)
      m.frame(0,.037,0,0,0,-.814,()=>{
        m.round(0,0,0,[[-.154,.134],[0,.346],[.106,.421],[.14,.418]], [dark,grey,violet])
        m.disc(0,.145,0,.359,.017,steel)
        m.rod([0,.15,0],[0,.354,0],.029,grey)
        m.gem(0,.361,0,.128,.106,.125,'+#dd65ff')
      })
      m.finish('radar',0,1.004,0)
      break
  }
  b.finish('chassis')
}
