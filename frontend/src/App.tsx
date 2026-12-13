import { useEffect, useState } from 'react';
import { AlertCircle, Compass, Sparkles, ArrowLeft } from 'lucide-react';
import { PromptBasedPlanner } from './components/PromptBasedPlanner';
import { ItineraryWithMap } from './components/ItineraryWithMap';
import { AdaptiveAlert } from './components/AdaptiveAlert';
import { VisualJourneyPlayer } from './components/VisualJourneyPlayer';
import { MonetizationPanel } from './components/MonetizationPanel';
import { JourneyJournal } from './components/JourneyJournal';
import { buildLocalPlan, type ItineraryResponse, type SafetyRecommendation, type TripRequest } from './lib/tripPlan';
import './App.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : 'https://tripex-mvp.onrender.com');

function App() {
  const [isPremium, setIsPremium] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [screen, setScreen] = useState<'plan' | 'trip'>('plan');
  const [trip, setTrip] = useState<TripRequest | null>(null);
  const [itineraryData, setItineraryData] = useState<ItineraryResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadingStages = [
    { label: 'Reading the dates, the season, and what you want to do...', pct: 28 },
    { label: 'Setting the pace for who is traveling...', pct: 64 },
    { label: 'Writing the day-by-day itinerary...', pct: 90 },
  ];

  useEffect(() => {
    if (!isLoading) return;
    const t1 = setTimeout(() => setLoadingStage(1), 900);
    const t2 = setTimeout(() => setLoadingStage(2), 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [screen]);

  const derivedMonetization = itineraryData
    ? {
        ...itineraryData.monetization,
        tier: isPremium ? 'Premium' : 'Free',
        show_ads: !isPremium,
      }
    : null;

  const handleGenerate = async (params: TripRequest) => {
    setLoadingStage(0);
    setIsLoading(true);
    setErrorMsg(null);
    setTrip(params);
    try {
      const response = await fetch(`${API_BASE_URL}/api/itinerary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: params.destination,
          budget: params.budget,
          duration: params.duration,
          has_isic: params.has_isic,
          is_premium: isPremium,
          simulate_hazard: params.simulate_hazard,
          lat: params.lat,
          lon: params.lon,
          start_date: params.start_date,
          end_date: params.end_date,
          travel_party: params.travel_party,
          travel_party_note: params.travel_party_note,
          interests: params.interests,
          interests_note: params.interests_note,
        }),
      });
      if (!response.ok) throw new Error('API server returned error');
      const data = await response.json();
      setItineraryData(data);
      setScreen('trip');
    } catch (err) {
      console.warn('Backend API not reachable. Building the itinerary in the browser.', err);
      setErrorMsg('Live planner is offline. This itinerary was built in the browser from your dates and picks.');
      setItineraryData(buildLocalPlan(params, isPremium));
      setScreen('trip');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyRecommendation = (rec: SafetyRecommendation) => {
    setItineraryData((prev) => {
      if (!prev) return prev;
      const updatedDays = prev.itinerary.days.map((day) => {
        if (day.day !== rec.day) return day;
        return {
          ...day,
          activities: day.activities.map((act) =>
            act.activity === rec.original_activity
              ? {
                  ...act,
                  activity: rec.recommended_activity,
                  location: rec.recommended_location || act.location,
                  description: `${rec.reason} (Approved adjustment)`,
                }
              : act
          ),
        };
      });
      return {
        ...prev,
        itinerary: { ...prev.itinerary, days: updatedDays },
      };
    });
  };

  const currentItinerary = itineraryData?.itinerary;

  return (
    <div className="min-h-screen font-sans text-white bg-brand-dark pb-16 antialiased selection:bg-brand-primary selection:text-white">
      <header className="sticky top-0 z-50 w-full border-b border-brand-border bg-brand-dark/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          <button type="button" onClick={() => setScreen('plan')} className="flex items-center space-x-3 group text-left">
            <div className="p-2.5 bg-gradient-to-tr from-brand-primary to-brand-secondary rounded-xl shadow-lg shadow-brand-primary/20 group-hover:rotate-12 transition duration-300">
              <Compass className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-white via-gray-200 to-brand-secondary bg-clip-text text-transparent">
                  Trip<span className="text-brand-secondary">EX</span>
                </h1>
                <span className="text-[10px] font-bold text-brand-primary px-2 py-0.5 rounded border border-brand-primary/20 bg-brand-primary/10">
                  MVP V1.0
                </span>
              </div>
              <p className="text-[10px] text-gray-400 font-semibold tracking-wide">THE ITINERARY COMES FIRST</p>
            </div>
          </button>

          <div className="flex items-center space-x-4">
            <button
              onClick={() => setIsPremium(!isPremium)}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition duration-300 border flex items-center space-x-1.5 shadow-md ${
                isPremium
                  ? 'bg-brand-accent/20 border-brand-accent text-brand-accent shadow-brand-accent/10'
                  : 'bg-[#111622] border-brand-border text-gray-400 hover:text-white'
              }`}
            >
              <Sparkles className={`h-4 w-4 ${isPremium ? 'text-brand-accent animate-pulse' : 'text-gray-500'}`} />
              <span>{isPremium ? 'Premium Active' : 'Go Premium'}</span>
            </button>
          </div>
        </div>
      </header>

      {isLoading && (
        <div className="max-w-3xl mx-auto px-4 mt-4">
          <div className="bg-[#111622] border border-brand-primary/40 rounded-xl p-3.5 shadow-lg space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2.5 text-brand-secondary font-bold">
                <div className="h-3.5 w-3.5 border-2 border-brand-secondary border-t-transparent rounded-full animate-spin" />
                <span>{loadingStages[loadingStage]?.label}</span>
              </div>
              <span className="text-[11px] font-extrabold text-brand-primary">{loadingStages[loadingStage]?.pct}%</span>
            </div>
            <div className="w-full h-1.5 bg-brand-dark rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-accent transition-all duration-700 ease-out"
                style={{ width: `${loadingStages[loadingStage]?.pct ?? 28}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {errorMsg && screen === 'trip' && (
        <div className="max-w-6xl mx-auto px-4 mt-4">
          <div className="flex items-center space-x-2.5 bg-brand-warning/10 border border-brand-warning/30 text-brand-warning rounded-xl p-3 text-xs font-bold">
            <AlertCircle className="h-4 w-4 text-brand-warning shrink-0" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8">
        {screen === 'plan' && (
          <div className="max-w-4xl mx-auto">
            <div className="mb-8 text-center">
              <h2 className="text-3xl md:text-4xl font-black mb-3">
                Plan your perfect trip with AI
              </h2>
              <p className="text-gray-400 leading-relaxed max-w-2xl mx-auto">
                Simply describe your trip in natural language. Our AI will create a detailed, budget-optimized itinerary with student discounts and show it on an interactive map.
              </p>
            </div>
            <PromptBasedPlanner onGenerate={handleGenerate} isLoading={isLoading} />
          </div>
        )}

        {screen === 'trip' && currentItinerary && trip && derivedMonetization && (
          <div className="space-y-8">
            {/* Back Button */}
            <button
              onClick={() => setScreen('plan')}
              className="flex items-center gap-2 text-sm font-semibold text-gray-400 hover:text-white transition group"
            >
              <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition" />
              Plan a different trip
            </button>

            {/* Header */}
            <div className="glass-panel rounded-3xl p-6 md:p-8">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-brand-secondary font-bold">
                    Your Personalized Itinerary
                  </p>
                  <h1 className="text-3xl md:text-4xl font-black mt-2 mb-3">
                    {currentItinerary.destination}
                  </h1>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Duration:</span>
                      <span className="font-bold text-white">{currentItinerary.duration} days</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Budget:</span>
                      <span className="font-bold text-brand-success">€{currentItinerary.budget_limit}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Total Cost:</span>
                      <span className="font-bold text-brand-success">
                        €{currentItinerary.financials?.total_student_cost || 0}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Savings:</span>
                      <span className="font-bold text-brand-primary">
                        €{currentItinerary.financials?.savings_value || 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Itinerary with Side-by-Side Map */}
            <ItineraryWithMap
              destination={currentItinerary.destination}
              days={currentItinerary.days}
              lat={trip.lat}
              lon={trip.lon}
              totalBudget={currentItinerary.budget_limit}
              totalCost={currentItinerary.financials?.total_student_cost || 0}
              savings={currentItinerary.financials?.savings_value || 0}
            />

            {/* Safety Backbone */}
            {itineraryData?.safety_backbone && (
              <AdaptiveAlert
                safety={itineraryData.safety_backbone}
                onApplyRecommendation={handleApplyRecommendation}
              />
            )}

            {/* Additional Features */}
            <section className="space-y-6 pt-4 border-t border-brand-border">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-gray-500 font-bold">
                  Additional Features
                </p>
                <h2 className="text-xl font-bold mt-1">Video Preview & Travel Journal</h2>
              </div>

              <VisualJourneyPlayer
                apiBaseUrl={API_BASE_URL}
                videoUrl={itineraryData?.visual_journey?.video_path || ''}
                overlays={itineraryData?.visual_journey?.overlays || []}
                isLoading={isLoading}
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <JourneyJournal
                  hasIsic={currentItinerary.has_isic}
                  savingsPercentage={currentItinerary.financials?.savings_percentage || 0}
                />
                <MonetizationPanel
                  tier={derivedMonetization.tier}
                  showAds={derivedMonetization.show_ads}
                  ads={derivedMonetization.ads || []}
                  financials={currentItinerary.financials}
                  onUpgrade={() => setIsPremium(true)}
                />
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
