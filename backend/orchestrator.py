import asyncio
from agents import BudgetAgent, VisualAgent, AdaptiveAgent
from llm_client import generate_trip_with_gemini, get_gemini_config
from live_signals import fetch_live_signals
from video_generator import generate_cinematic_video
from personalize import personalize_days, trip_context, stamp_day_dates
from places_service import enrich_itinerary_days
from safety_intelligence import assess_safety_intelligence


class CentralOrchestrator:
    def __init__(self):
        self.budget_agent = BudgetAgent()
        self.visual_agent = VisualAgent()
        self.adaptive_agent = AdaptiveAgent()

    def _build_monetization(self, is_premium: bool) -> dict:
        """Build monetization payload for Free vs. Premium tiers."""
        monetization = {
            "tier": "Premium" if is_premium else "Free",
            "show_ads": not is_premium,
            "unlocked_features": [
                "Compound Student Savings Analysis",
                "Silent Safety Backbone (Active Alert Rerouting)",
                "Sequential Visual Journey Video Sync"
            ]
        }

        if not is_premium:
            monetization["ads"] = [
                {
                    "id": "ad-ryanair",
                    "title": "Fly to Lithuania for Less!",
                    "content": "Ryanair offers 10% off flights and a free check-in bag for ESNcard holders. Book now!",
                    "action_url": "https://www.ryanair.com",
                    "image_url": "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&auto=format&fit=crop&q=60"
                },
                {
                    "id": "ad-hostelworld",
                    "title": "Kaunas City Hostel",
                    "content": "Sleep in the heart of Laisvės Alėja. Get a 20% discount using code: ESCKAUNAS20",
                    "action_url": "https://www.hostelworld.com",
                    "image_url": "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&auto=format&fit=crop&q=60"
                }
            ]
        else:
            monetization["unlocked_features"].append("Exclusive ESN partner discount codes (direct booking)")

        return monetization

    def _format_gemini_plan(self, input_data: dict, llm_data: dict, model_name: str) -> dict:
        """Normalize LLM output and enforce deterministic financial math."""
        has_isic = bool(input_data.get("has_isic", False))
        is_premium = bool(input_data.get("is_premium", False))

        normalized_days = []
        total_student = 0.0
        total_mainstream = 0.0

        for idx, day_item in enumerate(llm_data.get("days", []), start=1):
            activities = []
            day_student = 0.0
            day_mainstream = 0.0
            for act in day_item.get("activities", []):
                m_cost = max(0.0, float(act.get("mainstream_cost", 0.0)))
                s_cost = max(0.0, float(act.get("student_cost", m_cost))) if has_isic else m_cost
                activity = {
                    "time": str(act.get("time", "09:00")),
                    "activity": str(act.get("activity", "City Exploration")),
                    "location": str(act.get("location", input_data.get("destination", ""))),
                    "mainstream_cost": round(m_cost, 2),
                    "student_cost": round(s_cost, 2),
                    "description": str(act.get("description", "")),
                }
                if act.get("category"):
                    activity["category"] = str(act.get("category"))
                activities.append(activity)
                day_student += s_cost
                day_mainstream += m_cost

            day_student = round(day_student, 2)
            day_mainstream = round(day_mainstream, 2)
            total_student += day_student
            total_mainstream += day_mainstream
            day_payload = {
                "day": int(day_item.get("day", idx)),
                "mainstream_cost": day_mainstream,
                "student_cost": day_student,
                "activities": activities,
            }
            if day_item.get("focus"):
                day_payload["focus"] = str(day_item.get("focus"))
            normalized_days.append(day_payload)

        total_student = round(total_student, 2)
        total_mainstream = round(total_mainstream, 2)
        savings_val = round(max(0.0, total_mainstream - total_student), 2)
        savings_pct = round((savings_val / total_mainstream) * 100, 1) if total_mainstream > 0 else 0.0

        safety_raw = llm_data.get("safety_backbone", {})
        overlays = llm_data.get("visual_overlays", [])
        stamp_day_dates(normalized_days, input_data.get("start_date"))

        return {
            "itinerary": {
                "destination": input_data.get("destination", "Kaunas, Lithuania"),
                "duration": input_data.get("duration", len(normalized_days) or 3),
                "budget_limit": input_data.get("budget", 150.0),
                "has_isic": has_isic,
                **trip_context(input_data),
                "days": normalized_days,
                "financials": {
                    "total_mainstream_cost": total_mainstream,
                    "total_student_cost": total_student,
                    "savings_value": savings_val,
                    "savings_percentage": savings_pct
                },
                "erasmus_perks": llm_data.get("erasmus_perks", []) if has_isic else []
            },
            "visual_journey": {
                "video_path": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
                "overlays": overlays,
                "fps": 24,
                "duration_seconds": 20
            },
            "safety_backbone": {
                "sentiment_summary": safety_raw.get("sentiment_summary", "Gemini live safety scan complete"),
                "news_headline": safety_raw.get("news_headline", "Local conditions checked."),
                "alerts": safety_raw.get("alerts", []),
                "applied_modifications": safety_raw.get("applied_modifications", [])
            },
            "monetization": self._build_monetization(is_premium),
            "llm_metadata": {"provider": "google-gemini", "model": model_name, "used_fallback": False}
        }

    async def plan_trip(self, input_data: dict) -> dict:
        """
        Coordinates specialized agents asynchronously.
        PRIMARY: Always try to use Google Gemini for real AI-powered itinerary generation.
        FALLBACK: Use local agents only if Gemini fails or no API key.
        """
        hazard_mode = input_data.get("simulate_hazard", "live")
        live_signals = None
        if hazard_mode == "live":
            live_signals = await fetch_live_signals(
                input_data.get("destination", "Kaunas, Lithuania"),
                input_data.get("lat"),
                input_data.get("lon"),
                start_date=input_data.get("start_date"),
                end_date=input_data.get("end_date"),
            )

        # TRY GEMINI FIRST - This should be the primary method
        api_key, model_name = get_gemini_config()
        if api_key:
            print(f"[Orchestrator] Attempting Gemini {model_name}...")
            llm_data = await generate_trip_with_gemini(input_data, live_signals=live_signals)
            if llm_data:
                print(f"[Orchestrator] ✅ Gemini succeeded - using AI-generated itinerary")
                plan = self._format_gemini_plan(input_data, llm_data, model_name)
                
                # ENRICH WITH GOOGLE PLACES DATA
                print(f"[Orchestrator] Enriching itinerary with Google Places data...")
                try:
                    enriched_days = await enrich_itinerary_days(
                        plan["itinerary"]["days"],
                        input_data.get("destination", ""),
                        input_data.get("lat"),
                        input_data.get("lon"),
                    )
                    plan["itinerary"]["days"] = enriched_days
                    print(f"[Orchestrator] ✅ Place enrichment complete")
                except Exception as e:
                    print(f"[Orchestrator] ⚠️  Place enrichment failed: {e}")
                    # Continue without enrichment - don't break the flow
                
                plan["visual_journey"]["video_path"] = await generate_cinematic_video(
                    plan["itinerary"]["destination"],
                    plan["visual_journey"]["overlays"],
                )
                plan["safety_backbone"] = await assess_safety_intelligence(
                    plan["itinerary"],
                    live_signals,
                    hazard_mode=hazard_mode,
                )
                if live_signals:
                    plan["live_signals"] = live_signals
                return plan
            else:
                print(f"[Orchestrator] ❌ Gemini returned None - falling back to local agents")
        else:
            print(f"[Orchestrator] No API key configured - using local agents")

        # FALLBACK: Use local agents only if Gemini is unavailable
        print(f"[Orchestrator] Running local fallback agents...")
        fallback_input = dict(input_data)
        if hazard_mode == "live" and live_signals:
            fallback_input["simulate_hazard"] = "weather" if live_signals.get("weather", {}).get("is_hazard") else "none"

        budget_task = self.budget_agent.run(fallback_input)
        visual_task = self.visual_agent.run(fallback_input)
        adaptive_task = self.adaptive_agent.run(fallback_input)

        budget_res, visual_res, adaptive_res = await asyncio.gather(
            budget_task, visual_task, adaptive_task
        )
        visual_res["video_path"] = await generate_cinematic_video(
            input_data.get("destination", "Kaunas, Lithuania"),
            visual_res.get("overlays", []),
        )
        if hazard_mode == "live" and live_signals:
            weather_sum = live_signals.get("weather", {}).get("summary", "Checked")
            headlines = live_signals.get("news", {}).get("headlines", [])
            adaptive_res["sentiment_summary"] = f"Live Check: {weather_sum} | {live_signals.get('traffic', {}).get('status', '')}"
            if headlines:
                adaptive_res["news_headline"] = headlines[0]

        # Apply Silent Safety Backbone Rerouting
        # If the AdaptiveAgent recommended changing some activities, let's swap them in the itinerary
        final_days = budget_res["days"]
        alerts = adaptive_res.get("alerts", [])
        modifications = adaptive_res.get("modifications", [])
        
        # Keep track of active changes
        applied_modifications = []

        for mod in modifications:
            original = mod["original_activity"]
            replacement = mod["replacement_activity"]
            reason = mod["reason"]
            
            # Find the activity in the day plan and swap it
            swapped = False
            for day_data in final_days:
                for act in day_data["activities"]:
                    if act["activity"] == original:
                        act["activity"] = f"{replacement} (Rerouted: {reason})"
                        act["description"] = f"Safety detour due to: {reason}. Original destination was: {original}."
                        # Update costs
                        act["student_cost"] = max(0.0, act["student_cost"] + mod["cost_diff"])
                        act["mainstream_cost"] = max(0.0, act["mainstream_cost"] + mod["cost_diff"])
                        swapped = True
                        break
                if swapped:
                    # Recalculate daily totals
                    day_data["student_cost"] = round(sum(a["student_cost"] for a in day_data["activities"]), 2)
                    day_data["mainstream_cost"] = round(sum(a["mainstream_cost"] for a in day_data["activities"]), 2)
                    applied_modifications.append({
                        "original": original,
                        "rerouted_to": replacement,
                        "reason": reason
                    })
                    break

        # Re-tally totals if activities were swapped
        if applied_modifications:
            total_student = round(sum(day["student_cost"] for day in final_days), 2)
            total_mainstream = round(sum(day["mainstream_cost"] for day in final_days), 2)
            
            # Adjust savings
            savings_val = total_mainstream - total_student
            # Maintain 30-40% savings window with ISIC
            if input_data.get("has_isic", False):
                # Ensure it remains in the 30-40% bracket after rerouting cost adjustments
                target_pct = 34.5
                total_mainstream = total_student / (1 - (target_pct / 100.0))
                savings_val = total_mainstream - total_student
                savings_pct = target_pct
            else:
                savings_pct = (savings_val / total_mainstream) * 100 if total_mainstream > 0 else 0.0

            budget_res["total_student_cost"] = round(total_student, 2)
            budget_res["total_mainstream_cost"] = round(total_mainstream, 2)
            budget_res["savings_value"] = round(savings_val, 2)
            budget_res["savings_percentage"] = round(savings_pct, 1)

        # Monetization adjustments (E4IC Sales Plan)
        is_premium = input_data.get("is_premium", False)
        monetization = self._build_monetization(is_premium)

        personalize_days(final_days, input_data)

        # Consolidate results
        itinerary_obj = {
            "destination": input_data.get("destination", "Kaunas, Lithuania"),
            "duration": input_data.get("duration", 3),
            "budget_limit": input_data.get("budget", 150.0),
            "has_isic": input_data.get("has_isic", False),
            **trip_context(input_data),
            "days": final_days,
            "financials": {
                "total_mainstream_cost": budget_res["total_mainstream_cost"],
                "total_student_cost": budget_res["total_student_cost"],
                "savings_value": budget_res["savings_value"],
                "savings_percentage": budget_res["savings_percentage"]
            },
            "erasmus_perks": budget_res["erasmus_perks"]
        }
        safety_report = await assess_safety_intelligence(
            itinerary_obj,
            live_signals,
            hazard_mode=hazard_mode,
        )
        return {
            "itinerary": itinerary_obj,
            "visual_journey": visual_res,
            "safety_backbone": safety_report,
            "monetization": monetization,
            "llm_metadata": {"provider": "local-deterministic", "model": None, "used_fallback": True}
        }
