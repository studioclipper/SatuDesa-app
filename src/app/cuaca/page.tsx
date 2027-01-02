import { PublicWeather } from "@/components/weather/public-weather";

export const metadata = {
  title: "Cuaca Desa | SatuDesa",
  description: "Informasi prakiraan cuaca wilayah desa melalui integrasi APIPedia dan BMKG.",
};

export default function WeatherPage() {
  return <PublicWeather />;
}
