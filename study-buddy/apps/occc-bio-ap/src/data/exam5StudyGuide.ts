import type { Flashcard, UnitId } from '../types';
import type { StudyGuideItem } from './exam1StudyGuide';
import type { UnitQuestion } from './unitQuestions';

// Imported 2026-11-30. Prompts preserve the supplied Pages document.
// File: unit_five_study_guide.pages; internal heading: BIO 1314 STUDY GUIDE, UNIT FIVE, CHAPTER FIFTEEN & ELEVEN (33 prompts).
// Slides: A&P PowerPoint Unit 9 (Autonomic Nervous System, pp 554–574),
//         A&P PowerPoint Unit 10 (Muscular System), A&P PowerPoint Unit 11 (Muscle Physiology, pp 307–372 / 395–430).
// Map by subject/chapter to Exam 5 (curriculum units 9–10), not slide-deck numbering.
// Answers are authored study aids built from those slides, not an instructor answer key.
// The slides’ table images (Table 15.3 divisions, Table 15.5 organ effects, Table 10.4 fiber types) were
// read from the supplied decks, and Q1, Q8, Q10 and Q33 follow them.
export const EXAM5_SOURCE_NOTE =
  'Placed in Exam 5 (also the comprehensive final) because Chapters 15 and 11 match Units 9–10. The uploaded guide is titled Unit Five; its slides are numbered Units 9, 10 and 11 in the lecture decks. Answers are study aids built from those slides and their tables (15.3, 15.5, 10.4), not an official answer key. Two places where the slides and the guide do not line up are flagged inside the answers (beta receptors, Q7; the “five things” for contraction, Q24).';

interface Entry {
  n: number;
  unitId: UnitId;
  objective: number;
  prompt: string;
  answer: string;
  /** Practice question; the first choice is the correct one (rotated into place below). */
  q: string;
  choices: [string, string, string, string];
}

const ENTRIES: Entry[] = [
  {
    n: 1,
    unitId: 'unit-9',
    objective: 2,
    prompt:
      'Distinguish between the sympathetic nervous system and the parasympathetic nervous system with respect to divergence and effects on body systems.',
    answer:
      'Sympathetic (“fight or flight”) has a great deal of divergence: one preganglionic neuron synapses with many postganglionic neurons, so it stimulates many organs at once and its effects are widespread (heart rate, blood pressure, airflow, and glucose release go up; digestion and urination are suppressed). Parasympathetic (“rest and digest”) has much less divergence, so it acts on target organs selectively (heart rate slows; digestion, salivation, urination and defecation are promoted; pupil constricts). Origin: sympathetic is thoracolumbar (T1–L2); parasympathetic is craniosacral (CN III, VII, IX, X and S2–S4). Table 15.3: neural divergence is extensive vs minimal, and effects are often widespread and general vs more specific and local.',
    q: 'Which statement correctly contrasts divergence in the two ANS divisions?',
    choices: [
      'Sympathetic shows much more divergence, giving widespread effects; parasympathetic is more selective',
      'Parasympathetic shows much more divergence, giving widespread effects; sympathetic is more selective',
      'Both divisions show identical divergence',
      'Neither division shows divergence because each uses a single neuron',
    ],
  },
  {
    n: 2,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'Describe pre and post ganglionic length of the sympathetic nervous system.',
    answer:
      'Sympathetic preganglionic neurons are short and synapse in ganglia close to the spinal cord (paravertebral ganglia beside the spinal column, or prevertebral ganglia anterior to it, such as celiac and mesenteric). Postganglionic neurons are long and travel the rest of the way to the target organ.',
    q: 'In the sympathetic division, the neurons are typically:',
    choices: [
      'Short preganglionic and long postganglionic',
      'Long preganglionic and short postganglionic',
      'Long preganglionic and long postganglionic',
      'Short preganglionic and short postganglionic',
    ],
  },
  {
    n: 3,
    unitId: 'unit-9',
    objective: 2,
    prompt:
      'List the neurotransmitters released by the sympathetic nervous system pre-ganglionic and post-ganglionic.',
    answer:
      'All preganglionic neurons release acetylcholine (ACh), so they are cholinergic and excite the postganglionic neuron. Postganglionic neurons generally release norepinephrine (NE), so they are adrenergic and may excite or inhibit the target. Exception: sympathetic postganglionic fibers to sweat glands and some blood vessels release ACh (cholinergic). The response depends on the receptor type on the target organ.',
    q: 'Which pair of neurotransmitters is released by a typical sympathetic preganglionic and postganglionic neuron?',
    choices: [
      'ACh, then norepinephrine',
      'Norepinephrine, then ACh',
      'ACh, then ACh',
      'Epinephrine, then dopamine',
    ],
  },
  {
    n: 4,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'What is meant by an adrenergic receptor?',
    answer:
      'An adrenergic receptor is a membrane receptor on a target cell that binds norepinephrine (NE) or epinephrine. There are two classes, alpha (α1, α2) and beta (β1, β2). They generally work through G proteins and second messengers, and whether the response is excitatory or inhibitory depends on the receptor type, not on NE alone.',
    q: 'An adrenergic receptor is one that binds:',
    choices: [
      'Norepinephrine or epinephrine',
      'Acetylcholine',
      'Nicotine only',
      'Acetylcholinesterase',
    ],
  },
  {
    n: 5,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'List the steps of an excitatory adrenergic synaptic response.',
    answer:
      '(1) NE is released from the postganglionic terminal and binds an adrenergic receptor on the target cell membrane. (2) The receptor activates a G protein. (3) The G protein activates an effector enzyme (for example adenylate cyclase or phospholipase C). (4) The enzyme produces a second messenger (cAMP, or IP3/DAG). (5) The second messenger triggers the cell’s response, such as opening Ca2+ channels or releasing Ca2+ stores, which excites the cell (for example smooth-muscle contraction through α1). (6) NE is cleared by reuptake and enzymatic breakdown. Study-aid sequence: the slides state only that adrenergic receptors work via second-messenger systems.',
    q: 'Which sequence best matches an excitatory adrenergic response?',
    choices: [
      'NE binds receptor → G protein → enzyme → second messenger → excitatory cell response',
      'ACh opens a ligand-gated Na+ channel directly → acetylcholinesterase removes ACh',
      'NE enters the cell and binds DNA → new myelin is made',
      'Ca2+ binds troponin → tropomyosin moves → myosin binds actin',
    ],
  },
  {
    n: 6,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'What type of response is generally generated in alpha receptors?',
    answer:
      'Alpha-1 (α1) receptors usually produce an excitatory response (for example vasoconstriction of skin and visceral vessels). Alpha-2 (α2) receptors usually produce an inhibitory response.',
    q: 'Alpha-1 adrenergic receptors usually produce which response?',
    choices: [
      'Excitatory, such as vasoconstriction',
      'Inhibitory, such as bronchodilation',
      'Release of ACh from preganglionic terminals',
      'No effect on smooth muscle',
    ],
  },
  {
    n: 7,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'What type of response is generally generated in beta receptors?',
    answer:
      'Beta-1 (β1) receptors are excitatory in the heart: heart rate and force of contraction go up. Beta-2 (β2) receptors are inhibitory on smooth muscle: bronchioles dilate and the ciliary muscle relaxes for far vision. FLAG: the lecture text slide (“Receptors con’t”) states this the other way around (β1 usually inhibitory, β2 usually excitatory). Its own Table 15.5 shows beta effects as increased heart rate and force and bronchodilation, which match the answer given here. Confirm with Prof. Senter which wording the exam key uses.',
    q: 'Which pairing is correct for beta receptors?',
    choices: [
      'β1 in the heart increases rate and force; β2 relaxes bronchiole smooth muscle',
      'β1 in the heart slows the rate; β2 constricts bronchioles',
      'Both β1 and β2 constrict skin blood vessels',
      'Both β1 and β2 are blocked by atropine',
    ],
  },
  {
    n: 8,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'List the organs affected by the sympathetic nervous system and the action.',
    answer:
      'Per Table 15.5 (receptor in parentheses). Eye: pupil dilates (α); ciliary muscle relaxes for far vision (β); no effect on the lacrimal gland. Skin: sweat glands secrete (merocrine = muscarinic; apocrine = α); piloerector muscles contract, hair erection (α); fat breakdown (α, β). Adrenal medulla: hormone secretion (nicotinic). Heart: rate and force increase (β). Vessels: vasoconstriction in most viscera and skin (α); coronary vasodilation (β). Platelets: more clotting (α). Bronchioles: dilate (β); mucous secretion decreased (α) or increased (β). Kidneys: reduced urine output (α). Bladder wall: no effect; internal urinary sphincter contracts, urine retention (α). Digestive: thick mucous saliva (α); GI motility and secretion decreased; liver glycogen breakdown; pancreatic enzymes decreased; insulin decreased (α) or increased (β). Reproductive: orgasm / smooth-muscle roles stimulated (α); uterus relaxed (β) or labor contractions (α).',
    q: 'Which pair of effects is produced by the sympathetic division?',
    choices: [
      'Pupil dilation and bronchiole dilation',
      'Increased gut motility and pupil constriction',
      'Slowed heart rate and bladder emptying',
      'Increased salivary watery secretion and gallbladder contraction',
    ],
  },
  {
    n: 9,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'Describe the pre and post ganglionic length of the parasympathetic nervous system.',
    answer:
      'Parasympathetic preganglionic neurons are long (they arise from the brainstem or sacral cord and run nearly to the organ) and postganglionic neurons are short. Ganglia (terminal ganglia) lie near or within the target organ.',
    q: 'In the parasympathetic division, the neurons are typically:',
    choices: [
      'Long preganglionic, short postganglionic, with ganglia in or near the target organ',
      'Short preganglionic, long postganglionic, with ganglia in the sympathetic chain',
      'Short preganglionic and short postganglionic, with ganglia beside the spinal cord',
      'Long postganglionic with ganglia beside the spinal cord',
    ],
  },
  {
    n: 10,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'List the organs affected by the parasympathetic nervous system and the action.',
    answer:
      'Per Table 15.5 (all parasympathetic effects are muscarinic). Eye: pupil constricts; ciliary muscle contracts for near vision; lacrimal gland secretes. Heart: rate and force decrease; slight coronary vasodilation. Vessels: vasodilation in viscera, blushing in skin (minor; lecture: vasomotor tone is sympathetic only). Bronchioles: bronchoconstriction. Bladder wall: contracts; internal urinary sphincter relaxes, urine release. Digestive: thin serous saliva; GI motility and secretion increased; liver glycogen synthesis; pancreatic enzyme secretion increased. Reproductive: penile or clitoral erection and glandular secretion stimulated. No effect on sweat glands, piloerector muscles, adipose tissue, adrenal medulla, kidneys, mucous glands or insulin secretion.',
    q: 'Which pair of effects is produced by the parasympathetic division?',
    choices: [
      'Increased digestive motility and pupil constriction',
      'Increased heart rate and bronchodilation',
      'Glycogen breakdown in the liver and sweating',
      'Pupil dilation and contraction of the internal urethral sphincter',
    ],
  },
  {
    n: 11,
    unitId: 'unit-9',
    objective: 2,
    prompt:
      'List the neurotransmitters released by the parasympathetic nervous system pre ganglionic and post ganglionic.',
    answer:
      'Both are acetylcholine (ACh). Preganglionic neurons are cholinergic and excite the postganglionic neuron. Postganglionic neurons are also cholinergic and may excite or inhibit the target organ, depending on its receptor type.',
    q: 'Which neurotransmitter do parasympathetic preganglionic and postganglionic neurons release?',
    choices: [
      'ACh from both',
      'Norepinephrine from both',
      'ACh from the preganglionic neuron and norepinephrine from the postganglionic neuron',
      'Epinephrine from the postganglionic neuron',
    ],
  },
  {
    n: 12,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'What type of response is generated in nicotinic receptors?',
    answer:
      'Nicotinic receptors (named for the effect of nicotine) are always excitatory. They are ligand-gated ion channels that bind ACh and open. They are found on autonomic postganglionic neurons (at the synapse with the preganglionic neuron) and at the skeletal-muscle neuromuscular junction.',
    q: 'Nicotinic receptors produce which kind of response?',
    choices: [
      'Always excitatory, through ligand-gated channels',
      'Excitatory or inhibitory, through second messengers',
      'Always inhibitory',
      'They occur only on smooth muscle',
    ],
  },
  {
    n: 13,
    unitId: 'unit-9',
    objective: 2,
    prompt: 'What type of response is generated in muscarinic receptors?',
    answer:
      'Muscarinic receptors (named for a mushroom toxin) may be excitatory or inhibitory, depending on the target organ. They act through G proteins and second-messenger systems. They are found on target organs of parasympathetic postganglionic fibers and on sympathetic cholinergic targets such as sweat glands. Example: inhibitory in the heart (slows rate), excitatory in gut smooth muscle.',
    q: 'Muscarinic receptors produce which kind of response?',
    choices: [
      'Excitatory or inhibitory, through second messengers',
      'Always excitatory, through ligand-gated channels',
      'They occur only at the skeletal neuromuscular junction',
      'They bind only norepinephrine',
    ],
  },
  {
    n: 14,
    unitId: 'unit-10',
    objective: 3,
    prompt:
      'List and compare the three types of muscle tissue.  Give an example of where each type of muscle is found and how that muscle is activated by the nervous system.',
    answer:
      'Skeletal (voluntary): long, multinucleated, striated cells; found in muscles attached to bone (biceps brachii); activated by somatic motor neurons that release ACh at neuromuscular junctions. Cardiac (involuntary): single nucleus, branched cells, striated, with intercalated discs; found in the heart wall; autorhythmic (its own pacemaker), with the autonomic nervous system only speeding it up (sympathetic) or slowing it down (parasympathetic). Smooth (involuntary): single nucleus, fusiform cells, no striations, slow sustained contractions; found in walls of hollow organs and vessels (intestine, blood vessels); activated by autonomic nerves, hormones and stretch.',
    q: 'Which muscle type has branched cells with intercalated discs and is autorhythmic?',
    choices: ['Cardiac', 'Skeletal', 'Smooth', 'All three types'],
  },
  {
    n: 15,
    unitId: 'unit-10',
    objective: 2,
    prompt: 'List the characteristics that make muscle tissue special.',
    answer:
      'Excitability (responds to chemical signals, stretch or other stimuli with electrical changes in the membrane); conductivity (stimulation produces an action potential across the whole membrane); contractility (cells can shorten when stimulated); extensibility (can stretch up to three times resting length); elasticity (recoils to a shorter length after stretching).',
    q: 'The ability of a muscle cell to stretch up to three times its resting length is called:',
    choices: ['Extensibility', 'Excitability', 'Elasticity', 'Conductivity'],
  },
  {
    n: 16,
    unitId: 'unit-10',
    objective: 1,
    prompt: 'List the functions of muscle tissue.',
    answer:
      'Movement (of the body and of body contents, plus communication such as speech and expression); stability (posture and joint support); control of body openings (sphincters of the pupil, bile, food, urine and feces); heat production (as much as 85% of body heat); glycemic control (absorbing, storing and using glucose).',
    q: 'Muscle contraction can generate as much as what share of body heat?',
    choices: ['About 85%', 'About 10%', 'Exactly 50%', 'Less than 5%'],
  },
  {
    n: 17,
    unitId: 'unit-10',
    objective: 4,
    prompt: 'Define the terms:  muscle fiber, sarcolemma, sarcoplasmic reticulum, myofibril, myofilament and fascicle.',
    answer:
      'Muscle fiber (myofiber): a skeletal muscle cell. Sarcolemma: the cell membrane of the muscle fiber. Sarcoplasmic reticulum: the muscle cell’s endoplasmic reticulum, which stores Ca2+ (its end sacs are the terminal cisterns). Myofibril: the contractile unit inside a fiber, made of repeating sarcomeres. Myofilament: the actin (thin) and myosin (thick) protein filaments that make up a myofibril. Fascicle: a bundle of muscle fibers; a muscle is a collection of fascicles.',
    q: 'The sarcolemma is the:',
    choices: [
      'Cell membrane of a muscle fiber',
      'Endoplasmic reticulum of a muscle fiber',
      'Connective tissue around a fascicle',
      'Contractile protein unit of a myofibril',
    ],
  },
  {
    n: 18,
    unitId: 'unit-10',
    objective: 4,
    prompt: 'List and discuss location and function of the various coverings found in muscle tissue.',
    answer:
      'From smallest to largest: sarcolemma (cell membrane of the fiber); endomysium (areolar connective tissue surrounding each muscle fiber); perimysium (dense irregular connective tissue covering each fascicle); epimysium (dense irregular connective tissue covering the whole muscle, leading into the tendon). Together they bundle and protect fibers and carry nerves and blood vessels, and they transmit the pull of the fibers to the tendon.',
    q: 'Which connective-tissue covering surrounds a fascicle?',
    choices: ['Perimysium', 'Endomysium', 'Epimysium', 'Sarcolemma'],
  },
  {
    n: 19,
    unitId: 'unit-10',
    objective: 4,
    prompt: 'Where are troponin and tropomyosin found within the myofibril?  What is their significance?',
    answer:
      'They sit on the actin (thin) filaments of the sarcomere. The troponin–tropomyosin complex covers the myosin-binding (active) sites on actin when the muscle is relaxed. When Ca2+ binds troponin, the complex shifts off the sites so myosin heads can attach and contraction can occur.',
    q: 'Where are troponin and tropomyosin located, and what do they do at rest?',
    choices: [
      'On thin (actin) filaments, covering the myosin-binding sites',
      'On thick (myosin) filaments, covering the ATP-binding sites',
      'In the Z disc, anchoring the filaments',
      'In the sarcolemma, opening the ACh channels',
    ],
  },
  {
    n: 20,
    unitId: 'unit-10',
    objective: 5,
    prompt: 'Briefly describe the activities that occur during the sliding filament theory of contraction.',
    answer:
      'Ca2+ binds troponin and the troponin–tropomyosin complex lifts off the actin binding sites. A myosin head attaches to actin (cross-bridge). The myosin head pivots (power stroke) and pulls actin toward the M line, using the energy from ATP. ADP is released and a new ATP attaches, which detaches the myosin head and re-cocks it. The cycle repeats until the actin is pulled to the M line and the sarcomere is fully contracted. Sarcomeres shorten myofibrils, which shorten fibers, fascicles and then the whole muscle, so movement occurs. The filaments slide; they do not shorten.',
    q: 'During contraction according to the sliding filament theory:',
    choices: [
      'Myosin heads pull thin filaments toward the M line and the filaments slide past each other',
      'The thick filaments shorten while the thin filaments stay fixed',
      'The thin filaments shorten and the Z discs move apart',
      'Myosin heads pull thin filaments toward the Z disc',
    ],
  },
  {
    n: 21,
    unitId: 'unit-10',
    objective: 5,
    prompt: 'What is the role of calcium for muscle contraction?',
    answer:
      'Ca2+ is the trigger. Entering the axon terminal it causes ACh vesicles to release ACh at the neuromuscular junction. Released from the sarcoplasmic reticulum, it binds troponin, which moves tropomyosin off the actin binding sites so cross-bridges can form. Relaxation occurs when Ca2+ is removed from the sarcoplasm and tropomyosin covers the sites again.',
    q: 'What does Ca2+ do inside the muscle fiber to start contraction?',
    choices: [
      'Binds troponin, moving tropomyosin off the actin binding sites',
      'Breaks down acetylcholine in the cleft',
      'Re-covers the actin binding sites',
      'Restores the resting membrane potential',
    ],
  },
  {
    n: 22,
    unitId: 'unit-10',
    objective: 5,
    prompt:
      'Name the neurotransmitter that is released at the neuromuscular junction and the enzyme that deactivates it.  What are the functions of both?',
    answer:
      'Acetylcholine (ACh) is released from the synaptic knob. It diffuses across the synaptic cleft and binds ligand-gated Na+ channels on the motor end plate, depolarizing the sarcolemma and starting the action potential. Acetylcholinesterase (AChE) is the enzyme in the cleft that breaks ACh down. This ends the signal so the fiber is not stimulated continuously and can relax and respond to the next impulse.',
    q: 'Which enzyme breaks down acetylcholine at the neuromuscular junction?',
    choices: ['Acetylcholinesterase', 'ATPase', 'Creatine kinase', 'Myokinase'],
  },
  {
    n: 23,
    unitId: 'unit-10',
    objective: 5,
    prompt: 'What is meant by neuromuscular junction?',
    answer:
      'The neuromuscular junction (NMJ) is the synapse between a motor neuron’s axon terminal and a skeletal muscle fiber. It has a synaptic knob (expanded axon terminal) holding synaptic vesicles filled with ACh, a synaptic cleft (the gap), and the motor end plate (the part of the sarcolemma facing the knob).',
    q: 'The neuromuscular junction is the:',
    choices: [
      'Synapse between a motor neuron terminal and a skeletal muscle fiber’s motor end plate',
      'Junction between two adjacent muscle fibers',
      'Attachment of a tendon to bone',
      'Synapse between two interneurons in the spinal cord',
    ],
  },
  {
    n: 24,
    unitId: 'unit-10',
    objective: 5,
    prompt: 'What five things are necessary for muscle contraction to occur?',
    answer:
      'The slide “Required Components for Muscle Contraction to Occur” lists seven: (1) an action potential along an efferent (motor) nerve, (2) a motor unit, (3) calcium ions, (4) acetylcholine, (5) sodium and potassium ions, (6) the sodium/potassium pump, and (7) ATP. The guide asks for five, so if you must give exactly five, the safest set is nerve action potential, ACh, Ca2+, Na+/K+, and ATP. Ask Prof. Senter which five she wants.',
    q: 'Which list names components required for a muscle contraction to occur?',
    choices: [
      'Motor-nerve action potential, ACh, Ca2+, Na+/K+ ions, ATP',
      'Insulin, glucagon, thyroxine, bile, collagen',
      'Keratin, melanin, elastin, hyaluronic acid, ATP-free glucose',
      'Myelin alone',
    ],
  },
  {
    n: 25,
    unitId: 'unit-10',
    objective: 5,
    prompt: 'What is meant by the term motor unit?',
    answer:
      'A motor unit is one somatic motor neuron and all of the muscle fibers it innervates. When the neuron fires, all of its fibers contract together. The strength of a contraction depends on how many motor units are used. A single motor unit controls fibers of only one type.',
    q: 'A motor unit is:',
    choices: [
      'One somatic motor neuron and all the muscle fibers it innervates',
      'One muscle fiber and its blood supply',
      'One sarcomere between two Z discs',
      'One fascicle and its perimysium',
    ],
  },
  {
    n: 26,
    unitId: 'unit-10',
    objective: 8,
    prompt: 'What is a muscle twitch?',
    answer:
      'A twitch is the single contraction–relaxation event caused by a single nerve stimulus. No useful work is done by a single twitch.',
    q: 'A muscle twitch is:',
    choices: [
      'A single contraction and relaxation in response to one stimulus',
      'A sustained contraction from rapid repeated stimuli',
      'A partial contraction of a resting muscle',
      'A contraction that causes no change in tension',
    ],
  },
  {
    n: 27,
    unitId: 'unit-10',
    objective: 8,
    prompt: 'What is meant by recruitment?  And what are the two ways recruitment can be achieved?',
    answer:
      'Recruitment is increasing the number of motor units contracting so that more force is produced. Per the lecture it is achieved by (1) increasing the strength (intensity) of the nerve stimulation, and (2) increasing the frequency of stimulation, so that more twitches occur and summate and more motor units are stimulated.',
    q: 'Recruitment is achieved by increasing:',
    choices: [
      'The strength or the frequency of nerve stimulation, activating more motor units',
      'Only the number of sarcomeres in each fiber',
      'The amount of acetylcholinesterase in the cleft',
      'The resting length of the muscle',
    ],
  },
  {
    n: 28,
    unitId: 'unit-10',
    objective: 10,
    prompt: 'What is the difference between isometric and isotonic contractions?',
    answer:
      'Isometric: the muscle generates tension but its length does not change (pushing against a wall; postural muscles). Isotonic: the muscle generates tension and its length changes. Isotonic contractions are concentric (muscle shortens while maintaining tension, such as the biceps flexing the forearm) or eccentric (muscle lengthens while maintaining tension, such as the biceps stretching as the forearm extends).',
    q: 'Which statement correctly distinguishes isometric from isotonic contractions?',
    choices: [
      'Isometric: tension with no change in length; isotonic: tension with a change in length',
      'Isometric: tension with a change in length; isotonic: tension with no change in length',
      'Isometric contractions need no ATP; isotonic contractions do',
      'Isometric applies only to smooth muscle; isotonic only to cardiac muscle',
    ],
  },
  {
    n: 29,
    unitId: 'unit-10',
    objective: 8,
    prompt: 'Define the term and briefly describe the significance of muscle tone.',
    answer:
      'Muscle tone is the partial contraction of resting muscles, maintained by the central nervous system. Its significance: it keeps the optimum distance between actin and myosin filaments so the muscle can contract with maximum force when stimulated, and it supports posture and joint stability.',
    q: 'Muscle tone is:',
    choices: [
      'Partial contraction of resting muscle, maintained by the CNS',
      'Complete relaxation of a muscle',
      'Contraction without any ATP',
      'Loss of force after repeated stimulation',
    ],
  },
  {
    n: 30,
    unitId: 'unit-10',
    objective: 12,
    prompt: 'Define the term fibrillation.  What is the medical significance?',
    answer:
      'Fibrillation is random, uncoordinated twitching of individual muscle fibers rather than whole motor units. In skeletal muscle it is a sign of denervation (nerve damage) and shows up on an EMG. In the heart, atrial or ventricular fibrillation means the heart cannot pump effectively and ventricular fibrillation is life-threatening, treated with defibrillation.',
    q: 'Fibrillation is:',
    choices: [
      'Random, uncoordinated twitching of individual muscle fibers',
      'A strong coordinated contraction of a whole muscle',
      'The normal resting tone of a muscle',
      'An increase in muscle size from exercise',
    ],
  },
  {
    n: 31,
    unitId: 'unit-10',
    objective: 8,
    prompt: 'What is meant by the term convulsion?',
    answer:
      'A convulsion is an involuntary, violent, uncoordinated contraction of many motor units at once, as in an epileptic seizure. It can also result from toxins, fever or electrolyte disturbances.',
    q: 'A convulsion is:',
    choices: [
      'Violent, involuntary, uncoordinated contraction of many motor units',
      'A single twitch of one motor unit',
      'Complete relaxation of skeletal muscle',
      'Wasting of muscle from disuse',
    ],
  },
  {
    n: 32,
    unitId: 'unit-10',
    objective: 7,
    prompt: 'Define the terms flaccid and atrophy.',
    answer:
      'Flaccid describes a muscle that is limp and has lost its tone, for example after nerve damage. Atrophy is the wasting or shrinking of a muscle, caused by disuse or by loss of its nerve supply.',
    q: 'Which pair of definitions is correct?',
    choices: [
      'Flaccid: limp and lacking tone; atrophy: wasting or shrinkage',
      'Flaccid: rigid and overactive; atrophy: enlargement',
      'Flaccid: cramping; atrophy: growth after exercise',
      'Both terms mean sustained spasm',
    ],
  },
  {
    n: 33,
    unitId: 'unit-10',
    objective: 3,
    prompt: 'List the three types of muscle fibers and describe the basic differences between them.',
    answer:
      'Table 10.4. Slow fibers (Type I, slow oxidative): use ATP slowly, aerobic, extensive capillaries, red, slow contraction velocity, highest fatigue resistance, smallest diameter, many mitochondria, large myoglobin; most abundant in trunk and postural muscles; endurance (marathon running, posture). Intermediate fibers (Type IIa, fast aerobic): use ATP quickly, aerobic, extensive capillaries, red, fast contraction, high fatigue resistance, intermediate diameter, many mitochondria, large myoglobin; most abundant in lower-limb muscles; medium duration, moderate movement (walking, biking). Fast fibers (Type IIb, fast anaerobic): use ATP quickly, anaerobic, sparse capillaries, white (pale), fast contraction, low fatigue resistance, largest diameter, few mitochondria, small myoglobin; most abundant in upper-limb muscles; short, intense movement (sprinting, lifting). Lecture: most muscles contain all three types, the ratio sets speed and endurance, a single motor unit controls only one type, slow fibers dominate postural muscles of the back and calf, and fast fibers are densest in eye and hand muscles.',
    q: 'Which fiber type is slow oxidative, red, fatigue-resistant, and dominant in postural muscles?',
    choices: [
      'Type I',
      'Type IIb (fast glycolytic)',
      'Type IIa (intermediate)',
      'Smooth muscle fibers',
    ],
  },
];

export const EXAM5_STUDY_GUIDE: StudyGuideItem[] = ENTRIES.map((e) => ({
  id: `e5-sg-${String(e.n).padStart(2, '0')}`,
  number: String(e.n),
  unitId: e.unitId,
  objective: e.objective,
  prompt: e.prompt,
  answer: e.answer,
}));

export const EXAM5_LECTURE_NOTES: { id: string; title: string; bullets: string[] }[] = [
  {
    id: 'e5-note-1',
    title: 'ANS overview and visceral reflexes',
    bullets: [
      'The ANS maintains homeostasis: heart rate, respiration and airflow, blood pressure, body temperature, energy metabolism, digestion, defecation, urination, sexual function.',
      'Two divisions: sympathetic (“fight or flight”) and parasympathetic (“rest and digest”).',
      'Visceral reflex arc: receptor (chemo-, thermo-, mechano-, nociceptors) → afferent neuron to the posterior horn → integrating center / interneurons → efferent neuron from the anterior horn → effector gland or organ.',
      'Baroreceptor example: carotid baroreceptors sense higher pressure → glossopharyngeal nerve to the medulla → vagus nerve sends inhibitory signals to the cardiac pacemaker → heart rate decreases.',
    ],
  },
  {
    id: 'e5-note-2',
    title: 'Sympathetic vs parasympathetic',
    bullets: [
      'Sympathetic: short preganglionic (ACh, cholinergic), long postganglionic (generally NE, adrenergic). Much divergence, so diversified stimulation of many target organs.',
      'Parasympathetic: long preganglionic (ACh), short postganglionic (ACh, both cholinergic). Less divergence, so selective stimulation of target organs.',
      'Sympathetic cholinergic exceptions: sweat glands and some blood vessels.',
      'The response to a neurotransmitter depends on the type of receptor on the target organ.',
    ],
  },
  {
    id: 'e5-note-3',
    title: 'Receptors',
    bullets: [
      'Cholinergic (bind ACh): muscarinic (excitatory or inhibitory; second messengers) and nicotinic (always excitatory; ligand-gated channels; at the neuromuscular junction and on autonomic preganglionic and postganglionic neurons).',
      'Adrenergic (bind NE): alpha (α1 usually excitatory, α2 usually inhibitory) and beta (β1 excites the heart; β2 relaxes smooth muscle). The lecture text slide words the beta line the other way around, but Table 15.5 matches this note: check with Prof. Senter.',
      'Receptors work either through ligand-gated ion channels or through second-messenger systems.',
    ],
  },
  {
    id: 'e5-note-4',
    title: 'Dual actions of the two divisions',
    bullets: [
      'Autonomic tone: both divisions work on all organs at the same time to maintain homeostasis.',
      'Antagonistic effect: one excites and the other inhibits (heart rate, pupillary response).',
      'Cooperative effect: both stimulate for a unified result (salivation).',
      'Vasomotor tone: the sympathetic division alone controls blood vessel constriction and dilation, so it regulates blood pressure.',
    ],
  },
  {
    id: 'e5-note-5',
    title: 'Muscle tissue basics',
    bullets: [
      'Functions: movement, stability, control of openings (sphincters), heat production (up to 85%), glycemic control.',
      'Characteristics: excitability, conductivity, contractility, extensibility (up to 3× resting length), elasticity.',
      'Skeletal: multinucleated, long, striated, voluntary. Cardiac: one nucleus, branched, striated, intercalated discs, autorhythmic. Smooth: one nucleus, fusiform, no striations, slow sustained contractions.',
      'Terminology: muscle fiber = myofiber = muscle cell; sarcolemma = cell membrane; sarcoplasmic reticulum = ER, with terminal cisterns; transverse (T) tubules = invaginations of the sarcolemma; triad = T tubule + two terminal cisterns.',
    ],
  },
  {
    id: 'e5-note-6',
    title: 'Muscle structure and the sarcomere',
    bullets: [
      'Largest to smallest: muscle → fascicles → muscle fibers → myofibrils → myofilaments (actin and myosin).',
      'Coverings, smallest to largest: sarcolemma → endomysium (fiber) → perimysium (fascicle) → epimysium (whole muscle, leads to tendon).',
      'Sarcomere (Z disc to Z disc): actin (thin) filaments anchored to the Z disc, myosin (thick) filaments between them anchored with elastic fibers. Dystrophin links actin to the sarcolemma.',
      'A band = dark, myosin (and overlap). H band = middle of the A band, myosin only. I band = light, actin only. Z line/disc = anchor point that marks one sarcomere.',
    ],
  },
  {
    id: 'e5-note-7',
    title: 'Neuromuscular junction and excitation–contraction',
    bullets: [
      'NMJ: synaptic knob, synaptic vesicles (ACh), motor end plate (part of the sarcolemma), synaptic cleft.',
      'Action potential down the efferent axon → voltage-gated Ca2+ channels open at the knob → Ca2+ triggers ACh vesicle release → ACh crosses the cleft and opens ligand-gated Na+ channels on the sarcolemma → depolarization spreads along the sarcolemma and down the T tubules → voltage-gated Ca2+ channels open in the sarcoplasmic reticulum.',
      'Ca2+ binds troponin → tropomyosin moves off actin → myosin heads attach → ATP-powered power stroke pulls actin toward the M line → ADP released, new ATP attached → repeat.',
      'Relaxation: nerve signals stop, ACh stops being released (AChE clears it), Ca2+ is removed from the sarcoplasm, tropomyosin re-covers actin, myosin releases, elastic fibers restore the filaments.',
    ],
  },
  {
    id: 'e5-note-8',
    title: 'Contraction strength and types',
    bullets: [
      'Muscle tone: partial contraction at rest, kept by the CNS. Twitch: one stimulus, one contraction/relaxation, no work done. Recruitment: raise stimulus strength or frequency to bring in more motor units. Incomplete tetanus: sustained fluttering contraction with great force.',
      'Twitch strength is affected by prior tone, fatigue (K+, ADP/P, fuel depletion, electrolyte loss, ammonia), temperature, hydration, and stimulus frequency.',
      'Isometric: tension, no length change. Isotonic: tension with length change; concentric = shortens, eccentric = lengthens.',
      'Motor unit: one somatic motor neuron and all of the fibers it innervates; strength depends on how many motor units are used.',
    ],
  },
  {
    id: 'e5-note-9',
    title: 'Energy and fiber types',
    bullets: [
      'All muscles need ATP to “cock” the myosin heads. Aerobic respiration (needs oxygen plus glucose or fatty acids; fatty acids at rest or low intensity) vs anaerobic fermentation (quick bursts, 2 ATP per glucose, lactic acid cleared by the liver, causes oxygen debt).',
      'Quick phosphate systems: creatine kinase moves a phosphate from creatine phosphate to ADP; myokinase moves a phosphate from one ADP to another.',
      'Oxygen debt repayment: rebuild creatine phosphate, reoxygenate myoglobin, metabolize lactic acid in the liver, restore body temperature.',
      'Fiber types (Table 10.4): slow oxidative (Type I, red), intermediate / fast aerobic (Type IIa, red), fast anaerobic / glycolytic (Type IIb, white). Slow fibers dominate trunk and postural muscles (back, calf); IIa are most abundant in the lower limbs; fast fibers in the upper limbs, eye and hand.',
    ],
  },
];

export const exam5StudyGuideFlashcards: Flashcard[] = EXAM5_STUDY_GUIDE.map((item) => ({
  id: `e5-fc-${item.number.padStart(2, '0')}`,
  front: item.prompt,
  back: item.answer,
  systemId: item.unitId === 'unit-9' ? 'nervous' : 'muscular',
  tags: [item.unitId, 'exam-5', 'study-guide'],
  unitIds: [item.unitId],
}));

export const exam5StudyGuideQuestions: UnitQuestion[] = ENTRIES.map((e) => {
  const correctIndex = (e.n - 1) % 4;
  const options = [...e.choices];
  const [answer] = options.splice(0, 1);
  options.splice(correctIndex, 0, answer);
  return {
    id: `e5-mc-${String(e.n).padStart(2, '0')}`,
    unitId: e.unitId,
    objective: e.objective,
    prompt: e.q,
    options,
    correctIndex,
    explanation: e.answer,
  };
});
